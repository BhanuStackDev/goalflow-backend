import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth.routes";
import goalRoutes from "./routes/goal.routes";
import { env } from "./config/env";
import { prisma } from "./config/prisma";

const app = express();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({
      success: true,
      message: "GoalFlow API is running",
      database: "connected",
    });
  } catch (error) {
    console.error("Health database error:", error);
    return res.status(503).json({
      success: false,
      message: "API is running but database is unavailable",
      database: "disconnected",
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/goals", goalRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error:", error);
  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

const server = app.listen(env.port, () => {
  console.log(`GoalFlow API running on http://localhost:${env.port}`);
});

async function shutdown() {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);