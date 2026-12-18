# GateWeave AI — MCP Server & Tool Inventory

## Architecture & Transport
- **MCP Server:** `@gateweave/mcp-lifecycle-server` (`packages/mcp-lifecycle-server/dist/server.js`) built with `@modelcontextprotocol/sdk` (`McpServer` + `StdioServerTransport`).
- **MCP Host:** Express backend (`apps/api/src/mcp/client.ts`) connects privately over **stdio**; the MCP server is never exposed directly to the browser.
- **Execution Guard:** Consequential `WRITE` tools cannot run via unrestricted endpoints. `executeApprovedWorkflowAction` enforces:
  1. Authenticated actor & organization scope.
  2. Zod argument validation.
  3. Persisted `Approval` (`APPROVED`) matching the action's `approvedPlanHash`.
  4. Atomic `APPROVED/FAILED -> EXECUTING` transition & unique `idempotencyKey` check.
  5. Separate post-execution independent verification (`verification.service.ts`).

---

## Registered Tool Inventory

| Tool Name | Provider | Class | Approval | Mode | Verification |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `github_test_connection` | `GITHUB` | READ | No | LIVE | N/A |
| `github_list_collaborators` | `GITHUB` | READ | No | LIVE | N/A |
| `github_check_user_access` | `GITHUB` | READ | No | LIVE | N/A |
| `github_add_collaborator` | `GITHUB` | WRITE | Yes | LIVE | `github_check_user_access` |
| `github_remove_collaborator` | `GITHUB` | WRITE | Yes | LIVE | `github_check_user_access` |
| `drive_test_connection` | `GOOGLE_DRIVE` | READ | No | LIVE | N/A |
| `drive_list_files` | `GOOGLE_DRIVE` | READ | No | LIVE | N/A |
| `drive_list_permissions` | `GOOGLE_DRIVE` | READ | No | LIVE | N/A |
| `drive_grant_permission` | `GOOGLE_DRIVE` | WRITE | Yes | LIVE | `drive_list_permissions` |
| `drive_revoke_permission` | `GOOGLE_DRIVE` | WRITE | Yes | LIVE | `drive_list_permissions` |
| `drive_transfer_ownership` | `GOOGLE_DRIVE` | WRITE | Yes | LIVE | `MANUAL_REVIEW` if restricted |
| `docs_create_document` | `GOOGLE_DOCS` | WRITE | Yes | LIVE | `docs_get_document` |
| `docs_write_document` | `GOOGLE_DOCS` | WRITE | Yes | LIVE | `docs_get_document` |
| `docs_get_document` | `GOOGLE_DOCS` | READ | No | LIVE | N/A |
| `discord_test_connection` | `DISCORD` | READ | No | LIVE | N/A |
| `discord_list_roles` | `DISCORD` | READ | No | LIVE | N/A |
| `discord_get_member_roles` | `DISCORD` | READ | No | LIVE | N/A |
| `discord_assign_role` | `DISCORD` | WRITE | Yes | LIVE | `discord_get_member_roles` |
| `discord_remove_role` | `DISCORD` | WRITE | Yes | LIVE | `discord_get_member_roles` |
| `discord_send_notification` | `DISCORD` | WRITE | Yes | LIVE | N/A |
| `sandbox_get_state` | `GOOGLE_WORKSPACE` | READ | No | SANDBOX | N/A |
| `sandbox_suspend_workspace_user` | `GOOGLE_WORKSPACE` | WRITE | Yes | SANDBOX | `sandbox_get_state` |
| `sandbox_revoke_oauth_grant` | `GOOGLE_WORKSPACE` | WRITE | Yes | SANDBOX | `sandbox_get_state` |
| `sandbox_deactivate_slack_member` | `SLACK` | WRITE | Yes | SANDBOX | `sandbox_get_state` |
| `sandbox_transfer_document_ownership` | `GOOGLE_DRIVE` | WRITE | Yes | SANDBOX | `sandbox_get_state` |
| `sandbox_reassign_jira_task` | `JIRA` | WRITE | Yes | SANDBOX | `sandbox_get_state` |
| `sandbox_reclaim_license` | `SLACK` | WRITE | Yes | SANDBOX | `sandbox_get_state` |

## Live vs. Sandbox Limitations
- **GitHub:** Removing a direct collaborator does not revoke organization-level or team-inherited repository access.
- **Google Drive:** Revoking a direct permission ID does not remove inherited folder, group, or public link access; personal Gmail accounts cannot transfer ownership across domains.
- **Sandbox:** Operates on persistent local JSON simulation state (`executionMode: "SANDBOX"`), never contacts external APIs, and never silently replaces failed `LIVE` calls.
