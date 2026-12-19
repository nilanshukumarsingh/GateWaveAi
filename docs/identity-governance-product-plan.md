# GateWeave AI: product direction and company pitch

## The problem worth solving

Enterprises manage employees in one system, application permissions in many SaaS tools, and automation identities in cloud consoles, CI pipelines, service accounts, and AI products. The joiner/mover/leaver workflow is still commonly split between HR, IT, app owners, and spreadsheets. That leaves a gap between a business event (“this person or agent changed role”) and verified access changes across every system.

The next durable problem is not simply more AI features. It is **accountability for every identity that can act**: who owns it, what it can reach, who delegated that authority, when it expires, and how the organization can prove it was removed or contained.

## Pitch

**GateWeave is the identity change-control plane for people and automation.** It connects workforce events and non-human identities to scoped access decisions, human approvals, execution evidence, and verified cleanup. The first wedge is mid-market organizations that have outgrown spreadsheet-based access reviews but cannot justify a multi-quarter identity-governance deployment.

The product promise should be measurable: reduce time from an approved identity change to verified least-privilege access; reduce stale high-risk entitlements; and produce an evidence trail that an auditor can follow without reconstructing activity from tickets and provider logs.

## Why this direction is timely

- NIST's 2025 design tenets for agent identity call for distinct identities, credentials, and lifecycle controls for agents, with clear attribution to the people or systems that initiated actions. [NIST: Design Tenets for Agent Identity Management Systems](https://www.nist.gov/blogs/cybersecurity-insights/design-tenets-agent-identity-management-systems)
- Australia's ACSC-led guidance recommends unique identities for agents, a trusted registry, least-privilege scopes, human control points, and deterministic enforcement outside the model itself. [ACSC: Careful adoption of agentic AI services](https://www.cyber.gov.au/publication/careful-adoption-of-agentic-ai-services)
- NIST SP 800-53 AC-2 already sets a foundation for account authorization, monitoring, periodic review, and alignment with termination and transfer processes. [NIST SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf)
- Omada's 2025 survey of 500+ identity and security leaders identifies manual work and high total cost of ownership as ongoing problems with IGA adoption. Treat this as vendor-sponsored directional evidence, not a market-size estimate. [Omada: State of Identity Governance 2025](https://omadaidentity.com/wp-content/uploads/2025/01/Omada-Report-2025-State-of-IGA.pdf)

These sources support the problem direction; they do not prove demand for GateWeave. Customer interviews and paid pilots must validate willingness to pay, integration requirements, and buying ownership.

## Product plan

### Phase 1 — Make workforce access controls trustworthy (now)

- Enforce tenant-configurable grant duration, high-risk duration ceilings, and approval deadlines in the API, not just in the interface.
- Require independent manager and IT approval, block requester self-approval, record policy changes, and re-check policy at provisioning time.
- Automatically close expired requests and grants in the local ledger. Be explicit that sandbox ledger changes do not revoke access in an external provider.
- Add provider execution adapters only after each provider has a tested revoke, retry, reconciliation, and evidence contract.

### Phase 2 — Build an identity inventory that includes automation

- Add an explicit identity class: workforce, contractor, service account, workload, or AI agent.
- Give each non-human identity a named owner, business purpose, environment, credential reference (never store raw secrets), last-seen time, permissions, and upstream delegation chain.
- Import from cloud, source-control, CI/CD, SaaS, and agent platforms; first deliver discovery and ownership reconciliation, then controlled remediation.
- Flag ownerless identities, long-lived credentials, unused privileges, and delegation that exceeds the initiator's own authority.

### Phase 3 — Continuous review and evidence

- Start reviews on material changes: role change, owner departure, credential rotation failure, unusual activity, or scope expansion.
- Provide resource owners with small, evidence-backed review queues; preserve their decision, rationale, and follow-up result.
- Track the end-to-end control: detected → approved → executed → independently verified, including exceptions and provider errors.
- Package audit exports around control evidence; never present a product workflow as a certification or legal determination.

### Phase 4 — Safe response and controlled autonomy

- Add policy-based containment for high-confidence events: pause delegated credentials, narrow scope, or disable an agent identity, with a human escalation path and rollback.
- Require evidence and customer-defined thresholds before automatic action; keep model recommendations advisory and keep authorization in deterministic policy code.
- Add simulation mode so teams can see blast radius and downstream dependency impact before enabling remediation.

## Settings and product controls

The current Settings page should expose only controls already enforced by the backend: default grant duration, maximum grant duration, high-risk duration cap, and approval request window. Separation of duties stays on and is visible but not toggleable. Future agent identity controls must be labeled as roadmap until the identity registry and enforcement plane exist.

## Business model hypothesis

- **Starter:** per-employee tier with core lifecycle orchestration and a limited app catalog for teams moving off spreadsheets.
- **Governance:** per-employee plus managed-application tier with approvals, access reviews, and audit evidence.
- **Automation identity add-on:** priced by governed non-human identities or managed connectors, with usage bands rather than per-action pricing that discourages safe checks.
- **Services/enterprise:** paid integration onboarding, policy mapping, and support for customers requiring private networking or custom evidence retention.

These are packaging hypotheses, not final pricing. Validate the buyer (CISO, IT director, IAM lead, or compliance) and sales cycle with design partners before publishing price points.

## Prove it before scaling

Run 5–8 design-partner interviews, then 2–3 paid pilots. Measure baseline and outcome for time-to-deprovision, percentage of high-risk access with an owner and expiry, time to assemble audit evidence, and false-positive rate on flagged access. Require at least one real provider integration per pilot and independently verify revocation. Do not claim production revocation or compliance coverage from sandbox simulations.

## Risks to manage

- **Connector correctness:** one “successful” API response is not proof access is gone. Reconcile provider state after execution.
- **Over-automation:** agent behavior must not decide its own permissions; deterministic policies and human checkpoints govern high-impact actions.
- **Consent fatigue:** reserve approvals for meaningful risk and use scoped, time-bound policies for lower-risk tasks.
- **Market crowding:** differentiate through cross-system change evidence and a fast mid-market deployment, not a generic “AI IAM” label.
- **Privacy:** minimize identity and activity data; define retention, tenant boundaries, and audit access before expanding telemetry.
