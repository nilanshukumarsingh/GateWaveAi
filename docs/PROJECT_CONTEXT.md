# GateWeave AI — Project Context

## Overview
GateWeave AI is an enterprise SaaS platform for employee lifecycle orchestration, access governance, and HR-to-IT automation. It connects employee lifecycle events (onboarding, role changes, offboarding) with external applications, company documents, hardware assets, and SaaS licenses.

## Flagship Workflow: Verified Employee Offboarding
1. HR initiates offboarding for an employee.
2. The system discovers the employee's accessible applications, documents, hardware assets, and SaaS licenses.
3. Gemini AI generates a risk assessment and an ordered remediation plan.
4. Manager and IT Admin review and approve the plan (human-in-the-loop gate).
5. Approved actions execute via MCP tools (live free-tier APIs or clearly labeled sandbox tools).
6. The backend independently verifies each executed action and tracks `SUCCESSFUL`, `FAILED`, and `VERIFIED` states separately.
7. An offboarding report is generated with execution evidence, timestamps, approvals, and remaining risks.

## Engineering Guardrails
- Separate frontend, backend, and MCP integration responsibilities.
- Enforce RBAC authorization on the backend.
- Store all API credentials server-side only.
- Require human approval before consequential permission changes.
- Validate AI-generated plans with Zod before execution.
- Distinguish `LIVE` API execution from `SANDBOX` simulation.
- Append-only audit logs for consequential operations.
