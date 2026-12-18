# Privacy request demonstration

## Start the application

From the repository root, install dependencies if needed, generate Prisma Client and start the existing services:

```powershell
npm install
npm run db:generate
npm run dev
```

The local portal is `http://localhost:5173/privacy/request`; the internal privacy console is `http://localhost:5173/privacy` after signing in with an organization-admin, HR-admin or IT-admin demo account.

The development portal shows a local email-verification link after submission. This link is intentionally visible only when `NODE_ENV` is not `production`.

## Sandbox erasure path

Use the fictional subject `Rahul Mehta` / `rahul@example.test`, choose **Former employee**, choose **Request erasure**, and submit the privacy notice. The seeded dataset is synthetic and is labeled as a demo.

1. Open the local verification link and confirm the email.
2. In the internal request queue, open the generated request and record reviewer evidence, then choose **Verify exact identity**. The exact mapping comes from the fictional sandbox data.
3. Choose **Start discovery**. Results cover only the allowlisted HRMS inventory and exact-email sandbox records; the page lists the coverage limits.
4. Choose **Classify data**, then **Evaluate retention**. A sample customer record is configured as eligible after its illustrative period; the shared message is retained by policy; the finance record has a legal hold; the candidate example has an illustrative retention policy.
5. Choose **Generate fulfillment plan** and **Submit for approval**.
6. Sign in as a different user than the plan submitter. Approve the HR and IT decisions (an organization admin may satisfy either role). Self-approval is rejected.
7. Choose **Execute approved plan** and confirm review. The demo only deletes specifically identified rows from `PrivacySandboxRecord`; it does not change employee, hardware, access or live provider records.
8. Review the recorded independent verification. Blocked and unsupported items remain visible, so the outcome should be partial rather than falsely reported as fully fulfilled.

## Access export path

Submit an **Access my personal data** request for the same fictional contact, verify email and exact identity, run discovery, generate a plan, submit and approve it as a different user, then execute. Download the JSON response from the request console. The endpoint rechecks the current plan approvals, expiry and content hash before returning the redacted response.

## Data reset

The seed command is idempotent for the existing `acme-technologies` organization and only inserts missing privacy sample policies and records. It does not reset or delete existing GateWeave data. Sample retention rules are explicitly illustrative.
