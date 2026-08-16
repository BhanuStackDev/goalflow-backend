import { Request, Response } from "express";
import { prisma } from "../config/prisma";
import { AuthRequest } from "../middleware/auth.middleware";

const priorities = ["LOW", "MEDIUM", "HIGH"] as const;
const goalStatuses = ["ACTIVE", "PAUSED", "COMPLETED"] as const;
const actionStatuses = [
  "UPCOMING",
  "IN_PROGRESS",
  "COMPLETED",
  "MISSED",
  "SKIPPED",
] as const;

const progressStatuses = [
  "ON_TRACK",
  "NEEDS_ATTENTION",
  "BEHIND",
  "AHEAD",
  "COMPLETED",
] as const;

type ProgressStatus = (typeof progressStatuses)[number];

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim()
    ? value.trim()
    : undefined;
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.filter(
    (item): item is string =>
      typeof item === "string" && item.trim().length > 0
  );
}

function numberValue(value: unknown): number | undefined {
  if (typeof value !== "number") return undefined;
  if (!Number.isFinite(value)) return undefined;
  return value;
}

function dateValue(value: unknown): Date | undefined {
  if (typeof value !== "string") return undefined;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return undefined;
  }

  return date;
}

function enumValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === "string" &&
      allowed.includes(value as T)
    ? (value as T)
    : fallback;
}

function getGoalId(req: Request): string | null {
  const value = req.params.id;

  return typeof value === "string" && value.trim()
    ? value.trim()
    : null;
}

/**
 * Calculate meaningful goal status.
 *
 * This is intentionally not based only on percentage.
 *
 * Factors:
 * - goal timeframe
 * - expected progress
 * - completed actions
 * - missed actions
 * - completion state
 */
function calculateProgressStatus(
  goal: {
    startDate: Date;
    targetDate: Date;
    progress: number;
    status: string;
  },
  completedActions: number,
  totalActions: number,
  missedActions: number
): ProgressStatus {
  if (goal.status === "COMPLETED" || goal.progress >= 100) {
    return "COMPLETED";
  }

  const now = new Date();

  const start = goal.startDate.getTime();
  const target = goal.targetDate.getTime();
  const current = now.getTime();

  const totalDuration = Math.max(target - start, 1);
  const elapsedDuration = Math.min(
    Math.max(current - start, 0),
    totalDuration
  );

  const expectedProgress =
    (elapsedDuration / totalDuration) * 100;

  const actualProgress =
    totalActions > 0
      ? (completedActions / totalActions) * 100
      : goal.progress;

  if (actualProgress >= expectedProgress + 15) {
    return "AHEAD";
  }

  if (actualProgress + 20 < expectedProgress) {
    return "BEHIND";
  }

  if (missedActions > completedActions &&
      missedActions >= 2) {
    return "NEEDS_ATTENTION";
  }

  if (actualProgress + 10 < expectedProgress) {
    return "NEEDS_ATTENTION";
  }

  return "ON_TRACK";
}

async function findOwnedGoal(
  goalId: string,
  userId: string
) {
  return prisma.goal.findFirst({
    where: {
      id: goalId,
      userId,
    },
    include: {
      milestones: {
        include: {
          actions: true,
        },
        orderBy: {
          createdAt: "asc",
        },
      },
      actions: {
        orderBy: {
          createdAt: "asc",
        },
      },
      routines: true,
      progressHistory: {
        orderBy: {
          date: "desc",
        },
      },
    },
  });
}

async function refreshGoalProgress(
  goalId: string,
  userId: string
) {
  const goal = await findOwnedGoal(goalId, userId);

  if (!goal) return null;

  const totalActions = goal.actions.length;

  const completedActions = goal.actions.filter(
    (action) => action.status === "COMPLETED"
  ).length;

  const missedActions = goal.actions.filter(
    (action) => action.status === "MISSED"
  ).length;

  const progress =
    totalActions > 0
      ? Math.round(
          (completedActions / totalActions) * 100
        )
      : goal.progress;

  const progressStatus = calculateProgressStatus(
    goal,
    completedActions,
    totalActions,
    missedActions
  );

  const finalProgress =
    progressStatus === "COMPLETED"
      ? 100
      : Math.min(Math.max(progress, 0), 100);

  await prisma.goal.update({
    where: {
      id: goalId,
    },
    data: {
      progress: finalProgress,
      progressStatus,
      status:
        finalProgress >= 100
          ? "COMPLETED"
          : goal.status,
    },
  });

  return findOwnedGoal(goalId, userId);
}

/* =========================================================
   GOALS
========================================================= */

export async function createGoal(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const body = req.body ?? {};

    const title = stringValue(body.title);
    const category = stringValue(body.category);
    const startDate = dateValue(body.startDate);
    const targetDate = dateValue(body.targetDate);

    if (!title) {
      return res.status(400).json({
        success: false,
        message: "Goal title is required",
      });
    }

    if (!category) {
      return res.status(400).json({
        success: false,
        message: "Goal category is required",
      });
    }

    if (!startDate || !targetDate) {
      return res.status(400).json({
        success: false,
        message:
          "Valid startDate and targetDate are required",
      });
    }

    if (targetDate < startDate) {
      return res.status(400).json({
        success: false,
        message:
          "Target date cannot be before start date",
      });
    }

    const goal = await prisma.goal.create({
      data: {
        userId: req.userId,
        title,
        description:
          stringValue(body.description) ?? null,
        category,
        priority: enumValue(
          body.priority,
          priorities,
          "MEDIUM"
        ),
        startDate,
        targetDate,
        frequency:
          stringValue(body.frequency) ?? null,
        preferredDays:
          stringArray(body.preferredDays),
        preferredTime:
          stringValue(body.preferredTime) ?? null,
        progress: 0,
        progressStatus: "ON_TRACK",
      },
      include: {
        milestones: {
          include: {
            actions: true,
          },
        },
        actions: true,
        routines: true,
        progressHistory: true,
      },
    });

    await prisma.progressHistory.create({
      data: {
        goalId: goal.id,
        progress: 0,
        status: "ON_TRACK",
        note: "Goal created",
      },
    });

    const finalGoal = await findOwnedGoal(
      goal.id,
      req.userId
    );

    return res.status(201).json({
      success: true,
      message: "Goal created successfully",
      goal: finalGoal,
    });
  } catch (error) {
    console.error("Create goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create goal",
    });
  }
}

export async function getGoals(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goals = await prisma.goal.findMany({
      where: {
        userId: req.userId,
      },
      include: {
        milestones: {
          include: {
            actions: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        },
        actions: {
          orderBy: {
            dueDate: "asc",
          },
        },
        routines: true,
        progressHistory: {
          orderBy: {
            date: "desc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return res.json({
      success: true,
      count: goals.length,
      goals,
    });
  } catch (error) {
    console.error("Get goals error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch goals",
    });
  }
}

export async function getGoal(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);

    if (!goalId) {
      return res.status(400).json({
        success: false,
        message: "Goal id is required",
      });
    }

    const goal = await findOwnedGoal(
      goalId,
      req.userId
    );

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    return res.json({
      success: true,
      goal,
    });
  } catch (error) {
    console.error("Get goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch goal",
    });
  }
}

export async function updateGoal(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);

    if (!goalId) {
      return res.status(400).json({
        success: false,
        message: "Goal id is required",
      });
    }

    const existing = await findOwnedGoal(
      goalId,
      req.userId
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    const body = req.body ?? {};
    const data: Record<string, unknown> = {};

    const title = stringValue(body.title);
    const description = stringValue(body.description);
    const category = stringValue(body.category);
    const frequency = stringValue(body.frequency);
    const preferredTime =
      stringValue(body.preferredTime);

    if (title) data.title = title;
    if (description !== undefined) {
      data.description = description;
    }
    if (category) data.category = category;

    if (
      typeof body.priority === "string" &&
      priorities.includes(body.priority)
    ) {
      data.priority = body.priority;
    }

    const startDate = dateValue(body.startDate);
    const targetDate = dateValue(body.targetDate);

    if (startDate) data.startDate = startDate;
    if (targetDate) data.targetDate = targetDate;

    if (
      startDate &&
      targetDate &&
      targetDate < startDate
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Target date cannot be before start date",
      });
    }

    if (frequency !== undefined) {
      data.frequency = frequency;
    }

    if (Array.isArray(body.preferredDays)) {
      data.preferredDays =
        stringArray(body.preferredDays);
    }

    if (preferredTime !== undefined) {
      data.preferredTime = preferredTime;
    }

    if (
      typeof body.status === "string" &&
      goalStatuses.includes(body.status)
    ) {
      data.status = body.status;
    }

    if (
      typeof body.progress === "number" &&
      Number.isFinite(body.progress)
    ) {
      data.progress = Math.min(
        Math.max(body.progress, 0),
        100
      );
    }

    if (
      typeof body.progressStatus === "string" &&
      progressStatuses.includes(
        body.progressStatus
      )
    ) {
      data.progressStatus =
        body.progressStatus;
    }

    const updated = await prisma.goal.update({
      where: {
        id: goalId,
      },
      data,
    });

    const finalGoal = await refreshGoalProgress(
      updated.id,
      req.userId
    );

    return res.json({
      success: true,
      message: "Goal updated successfully",
      goal: finalGoal,
    });
  } catch (error) {
    console.error("Update goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update goal",
    });
  }
}

export async function deleteGoal(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);

    if (!goalId) {
      return res.status(400).json({
        success: false,
        message: "Goal id is required",
      });
    }

    const existing = await findOwnedGoal(
      goalId,
      req.userId
    );

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    await prisma.goal.delete({
      where: {
        id: goalId,
      },
    });

    return res.json({
      success: true,
      message: "Goal deleted successfully",
    });
  } catch (error) {
    console.error("Delete goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete goal",
    });
  }
}

/* =========================================================
   MILESTONES
========================================================= */

export async function createMilestone(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);

    if (!goalId) {
      return res.status(400).json({
        success: false,
        message: "Goal id is required",
      });
    }

    const goal = await prisma.goal.findFirst({
      where: {
        id: goalId,
        userId: req.userId,
      },
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    const title = stringValue(req.body?.title);

    if (!title) {
      return res.status(400).json({
        success: false,
        message: "Milestone title is required",
      });
    }

    const dueDate = dateValue(
      req.body?.dueDate
    );

    const milestone =
      await prisma.milestone.create({
        data: {
          goalId,
          title,
          description:
            stringValue(
              req.body?.description
            ) ?? null,
          dueDate: dueDate ?? null,
        },
        include: {
          actions: true,
        },
      });

    return res.status(201).json({
      success: true,
      message: "Milestone created successfully",
      milestone,
    });
  } catch (error) {
    console.error(
      "Create milestone error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to create milestone",
    });
  }
}

export async function updateMilestone(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);
    const milestoneId =
      typeof req.params.milestoneId === "string"
        ? req.params.milestoneId
        : null;

    if (!goalId || !milestoneId) {
      return res.status(400).json({
        success: false,
        message:
          "Goal id and milestone id are required",
      });
    }

    const milestone =
      await prisma.milestone.findFirst({
        where: {
          id: milestoneId,
          goalId,
          goal: {
            userId: req.userId,
          },
        },
      });

    if (!milestone) {
      return res.status(404).json({
        success: false,
        message: "Milestone not found",
      });
    }

    const data: Record<string, unknown> = {};

    const title = stringValue(
      req.body?.title
    );

    const description = stringValue(
      req.body?.description
    );

    const dueDate = dateValue(
      req.body?.dueDate
    );

    if (title) data.title = title;

    if (description !== undefined) {
      data.description = description;
    }

    if (dueDate) {
      data.dueDate = dueDate;
    }

    if (typeof req.body?.completed === "boolean") {
      data.completed = req.body.completed;
      data.completedAt = req.body.completed
        ? new Date()
        : null;
    }

    const updated =
      await prisma.milestone.update({
        where: {
          id: milestoneId,
        },
        data,
        include: {
          actions: true,
        },
      });

    return res.json({
      success: true,
      message: "Milestone updated successfully",
      milestone: updated,
    });
  } catch (error) {
    console.error(
      "Update milestone error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to update milestone",
    });
  }
}

/* =========================================================
   ACTIONS
========================================================= */

export async function createAction(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);

    if (!goalId) {
      return res.status(400).json({
        success: false,
        message: "Goal id is required",
      });
    }

    const goal = await prisma.goal.findFirst({
      where: {
        id: goalId,
        userId: req.userId,
      },
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    const title = stringValue(req.body?.title);

    if (!title) {
      return res.status(400).json({
        success: false,
        message: "Action title is required",
      });
    }

    let milestoneId: string | null = null;

    if (
      typeof req.body?.milestoneId === "string"
    ) {
      milestoneId =
        req.body.milestoneId;
    }

    if (milestoneId) {
      const milestone =
        await prisma.milestone.findFirst({
          where: {
            id: milestoneId,
            goalId,
          },
        });

      if (!milestone) {
        return res.status(400).json({
          success: false,
          message:
            "Milestone does not belong to this goal",
        });
      }
    }

    const dueDate = dateValue(
      req.body?.dueDate
    );

    const estimatedMinutes =
      numberValue(
        req.body?.estimatedMinutes
      );

    const action =
      await prisma.action.create({
        data: {
          goalId,
          milestoneId,
          title,
          description:
            stringValue(
              req.body?.description
            ) ?? null,
          dueDate: dueDate ?? null,
          preferredTime:
            stringValue(
              req.body?.preferredTime
            ) ?? null,
          estimatedMinutes:
            estimatedMinutes !== undefined
              ? Math.max(
                  1,
                  Math.round(
                    estimatedMinutes
                  )
                )
              : null,
          frequency:
            stringValue(
              req.body?.frequency
            ) ?? null,
          priority: enumValue(
            req.body?.priority,
            priorities,
            "MEDIUM"
          ),
          status: enumValue(
            req.body?.status,
            actionStatuses,
            "UPCOMING"
          ),
        },
      });

    const refreshed = await refreshGoalProgress(
      goalId,
      req.userId
    );

    return res.status(201).json({
      success: true,
      message: "Action created successfully",
      action,
      goal: refreshed,
    });
  } catch (error) {
    console.error(
      "Create action error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to create action",
    });
  }
}

export async function updateAction(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);
    const actionId =
      typeof req.params.actionId === "string"
        ? req.params.actionId
        : null;

    if (!goalId || !actionId) {
      return res.status(400).json({
        success: false,
        message:
          "Goal id and action id are required",
      });
    }

    const action =
      await prisma.action.findFirst({
        where: {
          id: actionId,
          goalId,
          goal: {
            userId: req.userId,
          },
        },
      });

    if (!action) {
      return res.status(404).json({
        success: false,
        message: "Action not found",
      });
    }

    const data: Record<string, unknown> = {};

    const title = stringValue(
      req.body?.title
    );

    const description = stringValue(
      req.body?.description
    );

    if (title) data.title = title;

    if (description !== undefined) {
      data.description = description;
    }

    const dueDate = dateValue(
      req.body?.dueDate
    );

    if (dueDate) {
      data.dueDate = dueDate;
    }

    if (
      typeof req.body?.preferredTime ===
      "string"
    ) {
      data.preferredTime =
        req.body.preferredTime;
    }

    const estimatedMinutes =
      numberValue(
        req.body?.estimatedMinutes
      );

    if (estimatedMinutes !== undefined) {
      data.estimatedMinutes = Math.max(
        1,
        Math.round(estimatedMinutes)
      );
    }

    if (
      typeof req.body?.frequency ===
      "string"
    ) {
      data.frequency = req.body.frequency;
    }

    if (
      typeof req.body?.priority === "string" &&
      priorities.includes(
        req.body.priority
      )
    ) {
      data.priority = req.body.priority;
    }

    if (
      typeof req.body?.status === "string" &&
      actionStatuses.includes(
        req.body.status
      )
    ) {
      data.status = req.body.status;

      data.completedAt =
        req.body.status === "COMPLETED"
          ? new Date()
          : null;
    }

    const updated =
      await prisma.action.update({
        where: {
          id: actionId,
        },
        data,
      });

    const goal =
      await refreshGoalProgress(
        goalId,
        req.userId
      );

    return res.json({
      success: true,
      message: "Action updated successfully",
      action: updated,
      goal,
    });
  } catch (error) {
    console.error(
      "Update action error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to update action",
    });
  }
}

export async function deleteAction(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const goalId = getGoalId(req);
    const actionId =
      typeof req.params.actionId === "string"
        ? req.params.actionId
        : null;

    if (!goalId || !actionId) {
      return res.status(400).json({
        success: false,
        message:
          "Goal id and action id are required",
      });
    }

    const action =
      await prisma.action.findFirst({
        where: {
          id: actionId,
          goalId,
          goal: {
            userId: req.userId,
          },
        },
      });

    if (!action) {
      return res.status(404).json({
        success: false,
        message: "Action not found",
      });
    }

    await prisma.action.delete({
      where: {
        id: actionId,
      },
    });

    const goal =
      await refreshGoalProgress(
        goalId,
        req.userId
      );

    return res.json({
      success: true,
      message: "Action deleted successfully",
      goal,
    });
  } catch (error) {
    console.error(
      "Delete action error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Failed to delete action",
    });
  }
}

/* =========================================================
   TODAY
========================================================= */

export async function getTodayActions(
  req: AuthRequest,
  res: Response
) {
  try {
    if (!req.userId) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const now = new Date();

    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    const actions = await prisma.action.findMany({
      where: {
        goal: {
          userId: req.userId,
        },
        dueDate: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      include: {
        goal: {
          select: {
            id: true,
            title: true,
            category: true,
            progress: true,
            progressStatus: true,
          },
        },
        milestone: true,
      },
      orderBy: [
        {
          status: "asc",
        },
        {
          dueDate: "asc",
        },
      ],
    });

    return res.json({
      success: true,
      date: startOfDay.toISOString(),
      count: actions.length,
      actions,
    });
  } catch (error) {
    console.error(
      "Get today actions error:",
      error
    );

    return res.status(500).json({
      success: false,
      message:
        "Failed to fetch today's actions",
    });
  }
}