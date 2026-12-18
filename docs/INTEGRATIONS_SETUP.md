# GateWeave AI — External Integrations Setup

All external integration credentials are stored **server-side only** in `apps/api/.env`. Missing integration credentials never block server startup; unconfigured providers report `NOT_CONFIGURED` or run in `SANDBOX` mode.

---

## 1. GitHub (Free Personal / Test Repository)
1. Go to **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens** (or Classic tokens).
2. Create a token scoped to your authorized test repository with `Administration: Read & write` (or `repo` scope for Classic) so collaborator listing, invitations, and removal work.
3. Set in `apps/api/.env`:
   ```env
   GITHUB_TOKEN=ghp_...
   GITHUB_OWNER=your-github-username
   GITHUB_REPO=your-test-repo
   ```
4. Test via **Integrations & MCP** in the UI or `POST /api/v1/integrations/:id/test`.

---

## 2. Google Drive & Google Docs (Free Personal Google Account, OAuth 2.0)
No Google Workspace Enterprise subscription is required.

1. **Create a Google Cloud Project:**
   - Visit https://console.cloud.google.com/ and create a new project (e.g., `GateWeave-AI-Dev`).
2. **Enable APIs:**
   - Go to **APIs & Services → Library**.
   - Enable **Google Drive API** and **Google Docs API**.
3. **Configure OAuth Consent Screen:**
   - Go to **APIs & Services → OAuth consent screen**.
   - Choose **External** (Testing mode).
   - Add scopes:
     - `https://www.googleapis.com/auth/drive`
     - `https://www.googleapis.com/auth/documents`
   - Under **Test users**, add your personal Google test email address(es).
4. **Create OAuth Client Credentials:**
   - Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Authorized redirect URI:
     ```
     http://localhost:5000/api/v1/integrations/google/callback
     ```
5. **Configure `apps/api/.env`:**
   ```env
   GOOGLE_CLIENT_ID=...apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=...
   GOOGLE_REDIRECT_URI=http://localhost:5000/api/v1/integrations/google/callback
   GOOGLE_REFRESH_TOKEN=
   ```
6. **Connect Your Test Account:**
   - Sign in as `ORG_ADMIN` or `IT_ADMIN`, call `GET /api/v1/integrations/google/connect` to get the `authUrl`, open it in your browser, approve consent, and copy the refresh token if you want persistence across server restarts.

---

## 3. Discord (Free Test Server Bot)
1. Go to https://discord.com/developers/applications and create an application.
2. Under **Bot**, generate a Bot Token and enable **Server Members Intent** if needed.
3. Invite the bot to your test Discord server with `Manage Roles` and `Send Messages` permissions (ensure the bot's role sits above any roles it will assign/remove).
4. Copy your test server's **Guild ID** (enable Developer Mode in Discord → right-click server → Copy Server ID).
5. Set in `apps/api/.env`:
   ```env
   DISCORD_BOT_TOKEN=...
   DISCORD_GUILD_ID=...
   ```
