# GateWeave AI — API Reference (`/api/v1`)

All protected endpoints require an HTTP-only `gw_session` cookie (or `Authorization: Bearer <jwt>`), enforce backend RBAC, and scope queries by `organizationId`.

## Health & Auth
- `GET /api/v1/health` — Backend & PostgreSQL health check.
- `POST /api/v1/auth/login` — Email/password login (`bcrypt` + HTTP-only JWT cookie).
- `POST /api/v1/auth/logout` — Clears session cookie.
- `GET /api/v1/auth/me` — Returns current authenticated user.

## Directory, Footprint & Dashboard
- `GET /api/v1/dashboard/overview` — Role-scoped live metrics & recent audit activity.
- `GET /api/v1/departments` — List organization departments.
- `GET /api/v1/employees` — Search, filter, sort, and paginate employees.
- `GET /api/v1/employees/:id` — Employee profile & resource counts.
- `POST /api/v1/employees` — Create employee (`ORG_ADMIN`, `HR_ADMIN`).
- `PATCH /api/v1/employees/:id` — Update employee (`ORG_ADMIN`, `HR_ADMIN`).
- `GET /api/v1/employees/:id/digital-footprint` — Recorded footprint & normalized savings.
- `POST /api/v1/employees/:id/digital-footprint/scan` — External discovery scan (`ORG_ADMIN`, `HR_ADMIN`, `IT_ADMIN`).

## Lifecycle Workflows & Approvals
- `POST /api/v1/employees/:id/offboard` — Initiate/resume offboarding (`ORG_ADMIN`, `HR_ADMIN`).
- `POST /api/v1/employees/:id/role-transition` — Analyze & create role transition plan.
- `POST /api/v1/workflows/onboard` — AI-assisted onboarding & Day 1–90 tasks.
- `PATCH /api/v1/workflows/onboarding-tasks/:taskId` — Toggle onboarding task completion.
- `GET /api/v1/workflows`, `GET /api/v1/workflows/:id` — List/inspect workflows.
- `POST /api/v1/workflows/:id/scan` — Run footprint scan for workflow.
- `POST /api/v1/workflows/:id/generate-plan` — Compute deterministic risk score + Gemini/demo plan.
- `PATCH /api/v1/workflows/:id/plan` — Edit plan (invalidates prior approvals).
- `POST /api/v1/workflows/:id/submit-for-approval` — Create Manager & IT Admin approvals bound to SHA-256 plan hash.
- `POST /api/v1/workflows/:id/execute` — Execute approved actions in dependency order via MCP.
- `POST /api/v1/workflows/:id/actions/:actionId/retry` — Retry failed action.
- `POST /api/v1/workflows/:id/actions/:actionId/verify` — Recheck provider verification.
- `POST /api/v1/workflows/:id/actions/:actionId/manual-completion` — Record manual completion evidence.
- `GET /api/v1/workflows/:id/report` — Generate full/partial offboarding report with SHA-256 digest.
- `GET /api/v1/approvals`, `GET /api/v1/approvals/:id` — List/inspect approvals.
- `POST /api/v1/approvals/:id/approve`, `POST /api/v1/approvals/:id/reject` — Record decision.

## Governance, Assets, Finance, AI & Integrations
- `GET /api/v1/access-requests`, `POST /api/v1/access-requests`, `POST /api/v1/access-requests/:id/provision`, `POST /api/v1/access-requests/process-expired`
- `GET /api/v1/risks`, `POST /api/v1/risks/scan`, `PATCH /api/v1/risks/:id/resolve`
- `GET/POST /api/v1/hardware`, `POST /api/v1/hardware/:id/assign`, `POST /api/v1/hardware/:id/request-return`, `POST /api/v1/hardware/:id/confirm-return`
- `GET/POST /api/v1/subscriptions`, `POST /api/v1/subscriptions/:id/assign`, `POST /api/v1/subscriptions/assignments/:assignmentId/reclaim`
- `GET/POST /api/v1/knowledge`, `POST /api/v1/copilot/chat`, `GET /api/v1/copilot/history`
- `GET /api/v1/audit-logs`, `GET /api/v1/audit-logs/export` (CSV)
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`
- `GET /api/v1/integrations`, `POST /api/v1/integrations/:id/test`, `PATCH /api/v1/integrations/:id`, `GET /api/v1/integrations/:id/tools`, `GET /api/v1/mcp/tools`
- `GET /api/v1/integrations/google/connect`, `/callback`, `/status`
- `GET/POST/DELETE /api/v1/mappings`, `GET /api/v1/org/applications`, `/users`, `/ai-status`, `PATCH /api/v1/org/users/:id/role`
- `POST /api/v1/dev/reset-sandbox` (dev-only)
