import "dotenv/config";

export const env = {
  port: Number(process.env.PORT ?? 5000),
  databaseUrl: process.env.DATABASE_URL ?? "",
  jwtSecret: process.env.JWT_SECRET ?? "development-secret",
};

if (!env.databaseUrl) {
  throw new Error("DATABASE_URL is not defined. Check backend/.env");
}