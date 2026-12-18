# GateWeave AI

Enterprise employee lifecycle, access governance, and HR-to-IT orchestration platform.

## Tech Stack
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, TanStack Query, Axios, React Router, Lucide React, Sonner
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Zod, JWT, bcrypt
- **Monorepo:** npm workspaces (`apps/web`, `apps/api`, `packages/shared`, `packages/mcp-lifecycle-server`)

## Prerequisites
- Node.js `>= 20`
- npm `>= 10`
- PostgreSQL database (local PostgreSQL or a free [Neon](https://neon.tech) PostgreSQL database)

## Setup & Development Commands

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   ```bash
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```
   Edit `apps/api/.env` and set `DATABASE_URL` and `JWT_SECRET`.

   **Option A — Local PostgreSQL:**
   ```env
   DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/gateweave_ai?schema=public"
   ```

   **Option B — Free Neon PostgreSQL:**
   1. Create a free project at https://neon.tech.
   2. Copy the pooled or direct PostgreSQL connection string from the Neon dashboard.
   3. Paste it into `apps/api/.env` as `DATABASE_URL="postgresql://..."`.

3. **Generate Prisma client, run migrations, and seed demo data:**
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

4. **Start backend and frontend in development mode:**
   ```bash
   npm run dev
   ```
   - Backend API: `http://localhost:5000` (`GET /api/v1/health`)
   - Frontend Web: `http://localhost:5173`

5. **Typecheck and build all workspaces:**
   ```bash
   npm run typecheck
   npm run build
   ```

## Demo Accounts (Development Only)
All seeded demo accounts use the development password `GateWeaveDemo@2026` and authenticate via `POST /api/v1/auth/login` (HTTP-only cookie session):

| Role | Name | Email |
| :--- | :--- | :--- |
| `ORG_ADMIN` | Vikram Malhotra | `vikram.admin@acme.test` |
| `HR_ADMIN` | Neha Gupta | `neha.hr@acme.test` |
| `IT_ADMIN` | Kabir Singh | `kabir.it@acme.test` |
| `MANAGER` | Priya Nair | `priya.manager@acme.test` |
| `EMPLOYEE` | Rohan Verma | `rohan.verma@acme.test` |

## Documentation
- [Project Context](docs/PROJECT_CONTEXT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Integrations Setup (GitHub, Google OAuth, Discord)](docs/INTEGRATIONS_SETUP.md)
- [MCP Tool Inventory & Verification](docs/MCP_TOOLS.md)
- [API Reference](docs/API_REFERENCE.md)
- [Flagship Demo Guide](docs/DEMO_GUIDE.md)
- [Final Setup Guide](docs/FINAL_SETUP.md)
- [Implementation Progress](docs/PROGRESS.md)
- [Privacy / DSAR Architecture](docs/DSAR_ARCHITECTURE.md)
- [Privacy Security Notes](docs/PRIVACY_SECURITY.md)
- [Privacy Demo Guide](docs/PRIVACY_DEMO_GUIDE.md)
- [Privacy Setup](docs/PRIVACY_SETUP.md)
- [Privacy Limitations](docs/PRIVACY_LIMITATIONS.md)

## Privacy Governance (Demonstration)

The privacy module adds an organization-scoped request portal at `/privacy/request` and reviewer console at `/privacy`. It supports exact-identity review, internal HRMS and fictional sandbox discovery, policy and legal-hold checks, versioned plans, distinct approvals, scoped sandbox correction/erasure, independent verification and an expiring sanitized JSON response. External provider privacy discovery/writes and jurisdiction-specific legal deadline rules are not implemented; see the limitations document before using real data.

