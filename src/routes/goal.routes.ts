import { Router } from "express";

import {
  createGoal,
  getGoals,
  getGoal,
  updateGoal,
  deleteGoal,
  createMilestone,
  updateMilestone,
  createAction,
  updateAction,
  deleteAction,
  getTodayActions,
} from "../controllers/goal.controller";

import { authMiddleware } from "../middleware/auth.middleware";

const router = Router();

router.use(authMiddleware);

/*
|--------------------------------------------------------------------------
| Goals
|--------------------------------------------------------------------------
*/

router.post("/", createGoal);

router.get("/", getGoals);

router.get("/today", getTodayActions);

router.get("/:id", getGoal);

router.put("/:id", updateGoal);

router.patch("/:id", updateGoal);

router.delete("/:id", deleteGoal);

/*
|--------------------------------------------------------------------------
| Milestones
|--------------------------------------------------------------------------
*/

router.post(
  "/:id/milestones",
  createMilestone
);

router.patch(
  "/:id/milestones/:milestoneId",
  updateMilestone
);

/*
|--------------------------------------------------------------------------
| Actions
|--------------------------------------------------------------------------
*/

router.post(
  "/:id/actions",
  createAction
);

router.patch(
  "/:id/actions/:actionId",
  updateAction
);

router.delete(
  "/:id/actions/:actionId",
  deleteAction
);

export default router;