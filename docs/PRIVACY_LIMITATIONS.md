# Privacy module limitations

## Implemented in this repository

- Public request submission for access, correction, erasure, consent withdrawal, portability, processing restriction and grievances.
- Secure reference-plus-token tracking; local-only email verification link; manual exact identity confirmation for employee or fictional sandbox identity mappings.
- Organization-scoped dashboard, queue, request detail, inventory map and list, plan, approvals, policies and legal holds.
- Exact-email discovery across allowlisted internal employee/access/hardware/license tables and a persistent, synthetic privacy sandbox dataset.
- Deterministic structured PII signal detection, JSON response redaction, configurable retention records, active legal holds, canonical plan hashes, separation of duties, and sandbox-only corrections/deletions with independent read-back.
- Expiring, authenticated JSON access response with source coverage notes and a content hash.

## Not implemented / not verified

- Privacy-specific MCP tools and direct MCP-driven discovery. Current privacy discovery runs through typed, tenant-scoped backend services; existing lifecycle MCP integrations are not privacy connectors.
- Live Google Drive/Docs, GitHub, Discord, Slack, Gmail, Jira, Microsoft 365, CRM, ATS or external HRMS privacy discovery or write operations. The capability panel explicitly marks these as unsupported or read-only.
- Gemini PII classification or AI copilot. No raw personal information is sent to the LLM.
- Public resend-verification endpoint, production email delivery, requester-facing response delivery, file uploads, PDF/CSV/ZIP exports or encrypted artifact storage.
- General manual identity override when no exact employee or demo mapping exists; unresolved identities remain blocked for review.
- Automated downstream erasure, source-specific consent updates, processing restrictions, backup deletion, or broad correction mappings. Unsupported items require manual action.
- Durable deadline worker, configured jurisdiction-specific deadline rules, extensions, reminders, escalations, trend analytics, reassignment UI, closure communications, and full privacy audit/report UI.
- Dedicated Privacy Officer/DPO/Legal roles, MFA/step-up authentication, separate CSRF token, and full automated security/end-to-end test suite.

Provider search permissions are not organization-wide discovery. Legal holds and sample retention policies are illustrative configuration records, not legal advice. The product must not claim statutory compliance or complete deletion across systems based on this demonstration.
