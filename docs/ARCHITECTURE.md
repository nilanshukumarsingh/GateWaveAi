# GateWeave AI — Architecture

## Modular Monolith Structure
GateWeave AI uses an npm-workspaces monorepo:
- `apps/web`: React + Vite + TypeScript + Tailwind CSS + TanStack Query frontend (port `5173`).
- `apps/api`: Node.js + Express + TypeScript + Prisma ORM + PostgreSQL backend (port `5000`).
- `packages/shared`: Shared TypeScript types, enums, and API response contracts.
- `packages/mcp-lifecycle-server`: MCP SDK tool definitions and execution adapters (live & sandbox).

## Database Architecture (PostgreSQL + Prisma)
Core domains modeled in `apps/api/prisma/schema.prisma`:
- **Organization & Identity:** `Organization`, `User`, `Department`, `Employee`
- **Integrations & Access:** `Integration`, `Application`, `EmployeeAccess`, `AccessRequest`
- **Assets & Licenses:** `HardwareAsset`, `Subscription`, `LicenseAssignment`
- **Lifecycle & Governance:** `LifecycleWorkflow`, `WorkflowAction`, `Approval`
- **Knowledge & Audit:** `KnowledgeDocument`, `AuditLog`

## Key Design Decisions
- **External vs. Internal IDs:** External provider resource/account IDs (`externalAccountId`, `externalResourceId`) are stored separately from internal UUIDs.
- **Evidence vs. Recommendations:** AI recommendations (`aiSummary`, `inputPayload`) are stored separately from `executionResult` and `verificationEvidence`.
- **Approval Integrity:** `Approval.approvedPlanHash` binds an approval decision to a specific action plan state; plan edits invalidate prior approvals.
- **Idempotency:** `WorkflowAction.idempotencyKey` is unique to prevent duplicate execution.

## Phase 2: Authentication, RBAC & Employee Directory
- **Session Auth:** `POST /api/v1/auth/login` verifies credentials with `bcrypt`, issues a signed JWT in an HTTP-only `gw_session` cookie, and records an `AUTH_LOGIN_SUCCESS` audit event. `authenticate` reloads the user from PostgreSQL on each protected request so disabled accounts or role changes take effect immediately.
- **RBAC & Tenant Isolation:** `authorizeRoles(...)` and `organizationScope` enforce role permissions and `organizationId` scoping on every protected endpoint (`ORG_ADMIN`, `HR_ADMIN`, `IT_ADMIN`, `MANAGER` scoped to self + direct reports, `EMPLOYEE` scoped to self).
- **Employee & Footprint APIs:** `/api/v1/employees` supports search/filtering/sorting/pagination, transactional creation/updates (disallowing direct `lifecycleStatus` mutations), and `/api/v1/employees/:id/digital-footprint` aggregates recorded access grants, hardware, licenses, and workflow counts with explicit `SANDBOX_DATA` / `DATABASE_INVENTORY` provenance labels.
- **Role-Scoped Dashboard:** `GET /api/v1/dashboard/overview` computes live metrics scoped by role (`ORGANIZATION`, `MANAGER_TEAM`, or `SELF`).
- **Append-Only Audit Service:** `recordAuditLog` sanitizes sensitive keys (`password`, `token`, `secret`, etc.) and writes immutable records to `AuditLog`.

## Phase 3: MCP Server & External Integrations
- **Private MCP Server (`@gateweave/mcp-lifecycle-server`):** Uses `@modelcontextprotocol/sdk` (`McpServer` + `StdioServerTransport`) to register 27 tools across GitHub, Google Drive, Google Docs, Discord, and a stateful JSON-persisted Sandbox adapter.
- **Trusted MCP Host (`apps/api/src/mcp/`):** Express connects over stdio (`client.ts`), discovers tools (`registry.service.ts`), enforces `Approval` + `approvedPlanHash` (`approval-guard.ts`), prevents duplicate execution (`execution.service.ts`), and runs independent post-execution verification (`verification.service.ts`).
- **Integrations & Footprint Scan:** `/api/v1/integrations` (connection tests, non-sensitive config, Google OAuth flow) and `POST /api/v1/employees/:id/digital-footprint/scan` compare recorded DB access against live/sandbox provider state without modifying permissions. See [MCP_TOOLS.md](./MCP_TOOLS.md) and [INTEGRATIONS_SETUP.md](./INTEGRATIONS_SETUP.md).
