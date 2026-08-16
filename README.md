# GoalFlow Backend

## Setup

1. Copy `.env.example` to `.env`.
2. Put your Prisma Dev `DATABASE_URL` in `.env`.
3. Install packages:

```powershell
npm install
```

4. Generate Prisma Client:

```powershell
npm run prisma:generate
```

5. Push the schema to the database:

```powershell
npm run prisma:push
```

6. Build:

```powershell
npm run build
```

7. Start development server:

```powershell
npm run dev
```

Health check:

```powershell
Invoke-RestMethod http://localhost:5000/api/health
```

## Important

This package does not contain your actual PostgreSQL database files or Prisma Dev API key. The `.env` file must contain the `DATABASE_URL` from your existing Prisma Dev server.
