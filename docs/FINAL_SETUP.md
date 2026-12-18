# GateWeave AI — Final Setup Guide

## 1. Install Dependencies
```bash
npm install
```

## 2. Configure PostgreSQL (Local or Neon)
Copy environment templates:
```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```
In `apps/api/.env`, set `DATABASE_URL` (local PostgreSQL or free https://neon.tech connection string) and `JWT_SECRET`.

## 3. Run Migrations & Seed Demo Data
```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

## 4. Configure Gemini AI (Optional — falls back to `DETERMINISTIC_DEMO` if omitted)
```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash
```

## 5. Configure GitHub Test Repository (Optional)
Create a Fine-grained PAT with `Administration: Read & write` on your test repo and set:
```env
GITHUB_TOKEN=ghp_...
GITHUB_OWNER=your-github-username
GITHUB_REPO=your-test-repo
```

## 6. Configure Google Cloud OAuth (Drive & Docs, Optional)
1. Create a Google Cloud project at https://console.cloud.google.com/.
2. Enable **Google Drive API** and **Google Docs API**.
3. Configure **OAuth consent screen** (External, Testing) and add your test Google account under **Test users**.
4. Create **OAuth 2.0 Client ID** (Web application) with redirect URI `http://localhost:5000/api/v1/integrations/google/callback` (or `https://gateweave-api.onrender.com/api/v1/integrations/google/callback` in production).
5. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` in `apps/api/.env`.
6. Sign in as `ORG_ADMIN` or `IT_ADMIN` and open `GET /api/v1/integrations/google/connect` to authorize your test account.

## 7. Configure Discord Bot (Optional)
1. Create a bot at https://discord.com/developers/applications with `Manage Roles` and `Send Messages`.
2. Invite it to your test server and set `DISCORD_BOT_TOKEN` and `DISCORD_GUILD_ID` in `apps/api/.env`.

## 8. Map Test Identities to Employees
Open **Integrations & MCP → External Account Mappings** in the UI to map fictional employees to your test GitHub username, Drive file IDs, or Discord user ID.

## 9. Build & Run Locally
```bash
npm run build
npm run dev
```
- Backend API + stdio MCP server: `http://localhost:5000` (`GET /api/v1/health`)
- Frontend Web: `http://localhost:5173`

## 10. Test Connectivity & Run Demo
Open **Integrations & MCP** to test provider connections and inspect all 27 MCP tools, then follow [DEMO_GUIDE.md](./DEMO_GUIDE.md).
