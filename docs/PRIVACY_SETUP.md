# Privacy module setup

## Database

The privacy schema is additive. Use the workspace scripts:

```powershell
npm run db:generate
npm run db:migrate
npm run db:seed
```

`db:migrate` uses Prisma's development migration workflow. For a controlled deployment, apply reviewed migrations with `npx prisma migrate deploy` from `apps/api`. Never use `migrate reset` on a database containing GateWeave data.

The current module uses the existing `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, and `NODE_ENV`. No additional credential is needed for local demonstrations. The local email adapter returns a verification link in the portal response; it is disabled when `NODE_ENV=production`.

## Local configuration

Set `NODE_ENV=development` and point `DATABASE_URL` at a non-production organization database. Set `FRONTEND_URL=http://localhost:5173`. Do not put a production secret or live dataset into a demo environment.

Before using the module with actual data, configure retention policies, legal hold ownership, request assignment, an email delivery provider, artifact encryption/storage, jurisdiction-specific deadlines and reviewer access. Live external writes remain disabled until a provider-specific privacy adapter, approval policy, independent verification and operational review are implemented.
