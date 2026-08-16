GoalFlow Backend

Production-ready REST API backend for GoalFlow, a goal and productivity management application.

Built with Node.js, Express, TypeScript, Prisma, and PostgreSQL, with JWT-based authentication and a Flutter mobile client.

🚀 Live API

Production API:
https://goalflow-backend-w4fq.onrender.com

API Base URL:
https://goalflow-backend-w4fq.onrender.com/api

The backend is deployed on Render. The free instance may spin down after inactivity, so the first request can take longer to respond.

✨ Features

User registration and login

JWT-based authentication and authorization

Secure password hashing with bcrypt

Authenticated user profile endpoint

Goal creation and management

Goal progress tracking

Goal action/task management

User-specific data access

PostgreSQL persistence

Prisma ORM

RESTful API architecture

CORS support

Production deployment on Render

Flutter client integration

🛠️ Tech Stack

Technology

Purpose

Node.js

JavaScript runtime

Express.js

REST API framework

TypeScript

Type-safe backend development

PostgreSQL

Relational database

Prisma

ORM and database access

JWT

Authentication and authorization

bcrypt

Password hashing

Flutter

Mobile client

Render

Backend and database deployment

🏗️ Architecture

Flutter Mobile App
        |
        | HTTPS / REST API
        v
+----------------------------+
|       Express API          |
|   Node.js + TypeScript     |
+----------------------------+
| Routes                     |
| Auth Middleware             |
| Controllers                |
| Prisma Client              |
+-------------+--------------+
              |
              v
       PostgreSQL Database

The backend follows a simple layered architecture:

Routes
  ↓
Middleware
  ↓
Controllers
  ↓
Prisma
  ↓
PostgreSQL

📁 Project Structure

goalflow-backend/
│
├── prisma/
│   ├── migrations/
│   └── schema.prisma
│
├── src/
│   ├── config/
│   │   ├── env.ts
│   │   └── prisma.ts
│   │
│   ├── controllers/
│   │   ├── auth.controller.ts
│   │   └── goal.controller.ts
│   │
│   ├── middleware/
│   │   └── auth.middleware.ts
│   │
│   ├── routes/
│   │   ├── auth.routes.ts
│   │   └── goal.routes.ts
│   │
│   └── server.ts
│
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── prisma.config.ts
├── tsconfig.json
└── README.md

🔌 API

Base URL

https://goalflow-backend-w4fq.onrender.com/api

Authentication

Method

Endpoint

Authentication

POST

/auth/register

Public

POST

/auth/login

Public

GET

/auth/me

JWT

Goals

Method

Endpoint

Authentication

GET

/goals

JWT

POST

/goals

JWT

PUT

/goals/:id

JWT

Goal actions

/goals/:id/...

JWT

Goal endpoints are protected and operate only on data belonging to the authenticated user.

🔐 Authentication

GoalFlow uses JWT-based authentication.

Authentication flow:

Client
  |
  | POST /auth/login
  v
Backend
  |
  ├── Validate credentials
  ├── Verify password
  └── Generate JWT
  |
  v
Client receives token
  |
  | Authorization: Bearer <token>
  v
Protected API
  |
  └── JWT verification

Protected requests must include:

Authorization: Bearer <token>

Passwords are hashed using bcrypt and are never stored as plain text.

💻 Local Development

Prerequisites

Make sure the following are installed:

Node.js

npm

PostgreSQL

Git

1. Clone the repository

git clone https://github.com/BhanuStackDev/goalflow-backend.git
cd goalflow-backend

2. Install dependencies

npm install

3. Configure environment variables

Create a .env file in the project root:

DATABASE_URL="your_postgresql_connection_string"

For local development, use your local PostgreSQL connection string.

Never commit .env or database credentials to GitHub.

4. Generate Prisma Client

npx prisma generate

5. Sync the database schema

npx prisma db push

6. Start the development server

npm run dev

The local API runs on:

http://localhost:5000

7. Build for production

npm run build

8. Start the production build

npm start

🗄️ Database & Prisma

The backend uses PostgreSQL with Prisma ORM.

Database schema:

prisma/schema.prisma

Useful Prisma commands:

npx prisma generate

npx prisma db push

npx prisma studio

🔑 Environment Variables

Variable

Required

Description

DATABASE_URL

Yes

PostgreSQL connection string

Example:

DATABASE_URL="postgresql://username:password@host:5432/database"

Production secrets are configured through Render and are not stored in the repository.

☁️ Production Deployment

The backend is deployed on Render.

Build Command

npm install && npx prisma generate && npm run build

Start Command

npm run start

Production Database

The production database is hosted on Render PostgreSQL.

The backend connects to PostgreSQL through the DATABASE_URL environment variable.

🧪 Development Checks

Run TypeScript type checking:

npx tsc --noEmit

Build the backend:

npm run build

The backend currently passes TypeScript analysis and production compilation successfully.

🛡️ Security

The project follows standard backend security practices:

JWT authentication for protected resources

bcrypt password hashing

Authentication middleware for protected routes

Environment-based secret management

.env excluded from Git

Production credentials managed through Render

No database credentials committed to source control

Never commit passwords, JWT secrets, database credentials, API keys, or other sensitive information to GitHub.

📱 Client Integration

The GoalFlow Flutter application communicates with the production backend through:

https://goalflow-backend-w4fq.onrender.com/api

This allows the mobile application to communicate with the backend over HTTPS without depending on a local development machine or local network IP address.

📊 Project Status

Component

Status

Backend API

🟢 Live

PostgreSQL

🟢 Connected

Authentication

🟢 JWT

ORM

🟢 Prisma

Deployment

🟢 Render

Flutter Client

🟢 Integrated

TypeScript

🟢 Passing

Production Build

🟢 Passing

🔗 Links

GitHub Repository
https://github.com/BhanuStackDev/goalflow-backend

Production API
https://goalflow-backend-w4fq.onrender.com

👨‍💻 Author

Bhanuday Urmaliya
AI Full Stack Developer

GitHub:
https://github.com/BhanuStackDev

📌 Project

GoalFlow is a goal and productivity management application focused on goal planning, progress tracking, and actionable tasks.

The project combines a Flutter mobile client with a REST API backend powered by Node.js, Express, TypeScript, Prisma, and PostgreSQL.

GoalFlow Backend — REST API for the GoalFlow application.