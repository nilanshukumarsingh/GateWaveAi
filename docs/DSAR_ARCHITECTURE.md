# GateWeave privacy request architecture

## Scope

The privacy module is an additive part of the existing application. It reuses the current Express API, Prisma client, organization scoping, session cookies, role middleware, audit log and React Query frontend.

The current end-to-end data path is:

```text
Public request portal
  -> organization-scoped privacy request
  -> expiring email-verification token (SHA-256 stored)
  -> reviewer confirms exact name + email mapping
  -> allowlisted HRMS inventory + fictional privacy sandbox discovery
  -> deterministic field-level PII signals and retention checks
  -> canonical, versioned action plan
  -> distinct HR/IT approvals
  -> sandbox-only writes or read-only live inventory
  -> independent read-back / absence check
  -> expiring sanitized JSON response
```

Gemini and MCP tools are not in the privacy authorization or execution path. The API decides what is discoverable and executable. Live provider writes are disabled.

## Persistence

The additive Prisma migration creates `PrivacyRequest`, `PrivacyRequestEvent`, `PrivacyDiscoveredItem`, `PrivacyAction`, `PrivacyApproval`, `PrivacyVerification`, `PrivacyExport`, `PrivacyRetentionPolicy`, `PrivacyLegalHold` and `PrivacySandboxRecord`. All records are organization-scoped; request-owned rows cascade only with their parent request. Actions carry an idempotency key and the exact plan version and hash. Approval records are bound to that same version and hash.

The fictional sandbox table stores the small synthetic records needed for stateful correction, deletion and verification demonstrations. The discovery inventory stores references and minimal metadata rather than copying live documents.

## Routes

Public routes (rate limited):

- `POST /api/v1/privacy/public/requests`
- `POST /api/v1/privacy/public/verify`
- `POST /api/v1/privacy/public/track`

Authenticated organization privacy team routes (ORG_ADMIN, HR_ADMIN, IT_ADMIN):

- `GET /api/v1/privacy/dashboard`, `/requests`, `/requests/:id`
- `PATCH /api/v1/privacy/requests/:id`
- `POST /api/v1/privacy/requests/:id/verify-identity`
- `POST /api/v1/privacy/requests/:id/discover`, `/classify`, `/evaluate-policy`, `/generate-plan`, `/submit-approval`, `/execute`, `/close`, `/reopen`
- `POST /api/v1/privacy/approvals/:id/approve` and `/reject`
- `GET /api/v1/privacy/exports/:id/download`
- `GET/POST /api/v1/privacy/policies`
- `GET/POST /api/v1/privacy/legal-holds` and `POST /legal-holds/:id/release`
- `GET /api/v1/privacy/connectors/capabilities`

Public tracking requires both the random reference and a 256-bit bearer secret, which is stored only as a hash and expires after 30 days. Email verification is single-use, 15 minutes, rate-limited, and attempt-limited.

## State and execution

The backend validates each transition and each prerequisite. Email verification moves the request to manual identity review; it does not authorize disclosure. A reviewer must confirm an exact employee or fictional sandbox identity mapping. Erasure and correction planning checks current retention policy and legal holds. Execution checks those rules again. Only rows in the privacy sandbox can be corrected or deleted; live HRMS and external-provider inventory is read-only. A successful write is followed by an independent database read.

Response bundles are generated after approval, contain only the scoped inventory plus limitations, are redacted before release, and expire after 24 hours. They are generated on demand rather than stored as plaintext artifacts. A SHA-256 hash detects source changes; it is an integrity check, not a tamper-proof log guarantee.

## Deadline semantics

The current portal uses a clearly labeled 30-day organization review target. It is not a configured statutory deadline. Framework labels are not exposed as selectable legal rules. Deadline extensions, reminders, automatic escalation and a durable scheduled worker are not implemented.
