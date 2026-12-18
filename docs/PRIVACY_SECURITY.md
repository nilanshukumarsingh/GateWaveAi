# Privacy module security notes

## Implemented controls

- Public create, email-confirmation and tracking endpoints use a per-IP rate limiter and Zod input validation.
- Verification and tracking credentials are high entropy, SHA-256 hashed at rest, expiry checked and compared in constant time. Verification is single use and limited to five attempts.
- Public tracking requires both a request reference and private tracking secret. It returns status and event names only, never request details or discovered personal data.
- Internal requests are protected by the existing HTTP-only session authentication and role checks. All database reads and writes include the authenticated organization ID; request IDs are checked within that organization.
- Discovery matches exact normalized email addresses. A name alone is never used for identity authorization. Email confirmation requires a second internal reviewer decision and exact name-plus-email mapping.
- Action plans are canonicalized and SHA-256 hashed. Approvals bind to a plan version and hash; the requester cannot approve their own plan. Correction and erasure require HR and IT approvals.
- Live provider writes are disabled. Erasure and correction operate only on the fictional `PrivacySandboxRecord` dataset. Legal holds and retention policy are rechecked immediately before execution.
- Sandbox writes have unique idempotency keys and independent database read-back verification. Export content is rebuilt and hash-checked before download.
- Audit events record hashes and references rather than raw request descriptions or document contents.
- PII signals use deterministic structured metadata and regular expressions. Raw personal content is not sent to Gemini.

## Protection limits

- Cookie-authenticated mutations rely on the existing `SameSite=Lax` session cookie and restricted CORS policy. A separate CSRF token is not implemented.
- The module has no privacy-specific MFA or step-up authentication. Destructive sandbox execution uses a review confirmation in the UI, but this is not a second authentication factor.
- Audit rows are append-oriented through application paths, but the database administrator can alter them. Hashes do not make the audit log tamper-proof.
- Email verification URLs are returned only by the explicitly labeled local development adapter. No production email transport is configured here.
- The request description is stored as provided; requesters are warned not to include passwords or government identifiers. File uploads are not supported.
- Regex-based third-party redaction is a best-effort aid, not complete or legally sufficient redaction. Review exported content before delivery.

Do not describe the module as legally certified or fully compliant. Configure jurisdiction-specific decisions with qualified privacy and legal reviewers.
