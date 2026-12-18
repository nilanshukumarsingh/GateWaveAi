# GateWeave AI — Flagship Offboarding Demo Guide

Use **Acme Technologies** and primary employee **Rahul Mehta (Senior Software Engineer)** for the hackathon demonstration.

All demo accounts share password `GateWeaveDemo@2026`.

## Step-by-Step Script
1. **HR Admin (`neha.hr@acme.test`):**
   - Sign in on `/login` using the **HR Admin** demo button.
   - Open **Employees** → click **Rahul Mehta** → inspect his digital footprint (GitHub repos, Google Drive docs, Discord role, MacBook Pro `ACM-HW-0042`, Figma & Slack licenses).
   - Click **Open Offboarding Console** (or navigate to **Offboarding**).
2. **Blast-Radius & AI Plan:**
   - Click **Scan Footprint** to run external/sandbox discovery.
   - Click **Generate AI Plan** to compute the deterministic risk score (`0–100`) and ordered remediation actions (document ownership transfer ordered before Drive revocation).
   - Click **Submit for Approval** (creates separate `MANAGER` and `IT_ADMIN` approvals bound to the SHA-256 plan hash).
3. **Manager (`priya.manager@acme.test`):**
   - Sign out and sign in as **Manager** (Priya Nair).
   - Open **Approvals**, inspect Rahul Mehta's plan, and click **Approve**.
4. **IT Admin (`kabir.it@acme.test`):**
   - Sign out and sign in as **IT Admin** (Kabir Singh).
   - Open **Approvals** and click **Approve** on the `IT_ADMIN` approval.
   - Open **Offboarding Console** → click **Execute Approved Plan** → confirm execution.
   - Observe actions execute in dependency order, independent verification run, and hardware manual review stay visible until confirmed.
   - Click **Manual Complete** on the hardware return task (or confirm return in **Hardware Assets**).
   - Click **Generate Report** to view/print/download the JSON report with its SHA-256 digest.
5. **Audit & Copilot:**
   - Open **Audit Logs** to inspect immutable execution and verification records.
   - Open **AI Copilot** and ask `"Explain Rahul Mehta's offboarding plan"`.
