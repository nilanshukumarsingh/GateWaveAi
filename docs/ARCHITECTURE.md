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
