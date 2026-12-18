import "dotenv/config";
import bcrypt from "bcrypt";
import {
  ActionStatus,
  ConnectionStatus,
  ExecutionMode,
  HardwareStatus,
  IntegrationProvider,
  LicenseStatus,
  LifecycleStatus,
  Prisma,
  PrismaClient,
  RiskLevel,
  UserRole,
  WorkflowStatus,
  WorkflowType,
} from "@prisma/client";

const prisma = new PrismaClient();

async function seedPrivacyDemo(organizationId: string) {
  const policies = [
    { name: "Fictional customer profile review", dataCategory: "CRM_CONTACT", jurisdiction: "ILLUSTRATIVE_DEMO", retentionDays: 90, legalBasis: "Illustrative demo policy. Confirm the applicable rule with counsel before use.", erasureEligible: true, anonymizeEligible: true, approvalRole: UserRole.HR_ADMIN },
    { name: "Fictional shared-message review", dataCategory: "SHARED_MESSAGE", jurisdiction: "ILLUSTRATIVE_DEMO", retentionDays: null, legalBasis: "Shared communications require contextual review; no automatic deletion is configured.", erasureEligible: false, anonymizeEligible: true, approvalRole: UserRole.HR_ADMIN },
    { name: "Fictional finance retention", dataCategory: "FINANCIAL_RECORD", jurisdiction: "ILLUSTRATIVE_DEMO", retentionDays: 2555, legalBasis: "Illustrative retention example only; not legal advice.", erasureEligible: false, anonymizeEligible: false, approvalRole: UserRole.HR_ADMIN },
    { name: "Fictional candidate resume review", dataCategory: "CANDIDATE_RESUME", jurisdiction: "ILLUSTRATIVE_DEMO", retentionDays: 30, legalBasis: "Illustrative demo policy. Confirm the applicable rule with counsel before use.", erasureEligible: true, anonymizeEligible: true, approvalRole: UserRole.HR_ADMIN },
  ];
  for (const policy of policies) {
    await prisma.privacyRetentionPolicy.upsert({
      where: { organizationId_dataCategory_version: { organizationId, dataCategory: policy.dataCategory, version: 1 } },
      create: { organizationId, ...policy, version: 1, isIllustrative: true },
      update: {},
    });
  }

  const oldDate = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const records = [
    { subjectName: "Rahul Mehta", subjectEmail: "rahul@example.test", source: "CRM Sandbox", resourceReference: "sandbox-crm-rahul-001", title: "Customer contact profile", dataCategory: "CRM_CONTACT", sensitivity: "PERSONAL", payload: { name: "Rahul Mehta", email: "rahul@example.test", phone: "+1 202-555-0147", customerId: "CUST-DEMO-1024", note: "Primary contact. Priya Nair can be reached at priya@example.test or +1 202-555-0188." }, createdAt: oldDate(120) },
    { subjectName: "Rahul Mehta", subjectEmail: "rahul@example.test", source: "Slack Sandbox", resourceReference: "sandbox-slack-rahul-001", title: "Shared project message", dataCategory: "SHARED_MESSAGE", sensitivity: "PERSONAL_AND_THIRD_PARTY", payload: { channel: "#demo-project", text: "Rahul Mehta shared the draft with Priya Nair (priya@example.test). Contact her at +1 202-555-0188 for review.", thirdPartyEmail: "priya@example.test" }, createdAt: oldDate(45) },
    { subjectName: "Rahul Mehta", subjectEmail: "rahul@example.test", source: "Finance Sandbox", resourceReference: "sandbox-finance-rahul-001", title: "Illustrative invoice record", dataCategory: "FINANCIAL_RECORD", sensitivity: "FINANCIAL", payload: { customerId: "CUST-DEMO-1024", invoiceReference: "INV-DEMO-2048", amount: "125.00", currency: "USD", contactEmail: "rahul@example.test" }, createdAt: oldDate(600) },
    { subjectName: "Rahul Mehta", subjectEmail: "rahul@example.test", source: "ATS Sandbox", resourceReference: "sandbox-ats-rahul-001", title: "Candidate resume record", dataCategory: "CANDIDATE_RESUME", sensitivity: "PERSONAL", payload: { name: "Rahul Mehta", email: "rahul@example.test", phone: "+1 202-555-0147", position: "Platform Engineer", resumeSummary: "Fictional candidate profile for a privacy workflow demonstration." }, createdAt: oldDate(60) },
  ];
  for (const record of records) {
    const { createdAt, ...data } = record;
    await prisma.privacySandboxRecord.upsert({
      where: { organizationId_source_resourceReference: { organizationId, source: record.source, resourceReference: record.resourceReference } },
      create: { organizationId, ...data, createdAt },
      update: {},
    });
  }
  const heldRecord = await prisma.privacyLegalHold.findFirst({ where: { organizationId, resourceReference: "sandbox-finance-rahul-001", active: true } });
  if (!heldRecord) {
    await prisma.privacyLegalHold.create({
      data: { organizationId, resourceReference: "sandbox-finance-rahul-001", dataCategory: "FINANCIAL_RECORD", reason: "Illustrative legal hold for the fictional privacy demonstration dataset.", createdById: "SYSTEM_SEED" },
    });
  }
}

async function main() {
  console.log("Seeding GateWeave AI database...");

  const existingOrg = await prisma.organization.findUnique({
    where: { slug: "acme-technologies" },
  });

  if (existingOrg) {
    await seedPrivacyDemo(existingOrg.id);
    console.log("Organization 'acme-technologies' already exists. Added missing fictional privacy demo data without overwriting workspace records.");
    return;
  }

  const passwordHash = await bcrypt.hash("GateWeaveDemo@2026", 10);

  // 1. Organization
  const org = await prisma.organization.create({
    data: {
      name: "Acme Technologies",
      slug: "acme-technologies",
    },
  });

  // 2. Departments
  const departmentData = [
    { name: "Engineering", description: "Core product engineering and platform infrastructure" },
    { name: "Human Resources", description: "People operations, onboarding, and compliance" },
    { name: "Product", description: "Product management and design" },
    { name: "Finance", description: "Accounting, procurement, and SaaS spend governance" },
    { name: "IT Operations", description: "Identity, endpoint security, and device management" },
  ];

  const departments = new Map<string, string>();
  for (const dept of departmentData) {
    const created = await prisma.department.create({
      data: {
        organizationId: org.id,
        name: dept.name,
        description: dept.description,
      },
    });
    departments.set(dept.name, created.id);
  }

  // 3. Five Demo Users (one per role)
  const orgAdmin = await prisma.user.create({
    data: {
      organizationId: org.id,
      fullName: "Vikram Malhotra",
      email: "vikram.admin@acme.test",
      passwordHash,
      role: UserRole.ORG_ADMIN,
    },
  });

  const hrAdmin = await prisma.user.create({
    data: {
      organizationId: org.id,
      fullName: "Neha Gupta",
      email: "neha.hr@acme.test",
      passwordHash,
      role: UserRole.HR_ADMIN,
    },
  });

  const itAdmin = await prisma.user.create({
    data: {
      organizationId: org.id,
      fullName: "Kabir Singh",
      email: "kabir.it@acme.test",
      passwordHash,
      role: UserRole.IT_ADMIN,
    },
  });

  const managerUser = await prisma.user.create({
    data: {
      organizationId: org.id,
      fullName: "Priya Nair",
      email: "priya.manager@acme.test",
      passwordHash,
      role: UserRole.MANAGER,
    },
  });

  const employeeUser = await prisma.user.create({
    data: {
      organizationId: org.id,
      fullName: "Rohan Verma",
      email: "rohan.verma@acme.test",
      passwordHash,
      role: UserRole.EMPLOYEE,
    },
  });

  // 4. Twelve Fictional Employees
  const priyaEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      userId: managerUser.id,
      employeeCode: "ACM-1001",
      fullName: "Priya Nair",
      email: "priya.manager@acme.test",
      designation: "Engineering Manager",
      departmentId: departments.get("Engineering")!,
      joiningDate: new Date("2022-03-15T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
  });

  const nehaEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      userId: hrAdmin.id,
      employeeCode: "ACM-1002",
      fullName: "Neha Gupta",
      email: "neha.hr@acme.test",
      designation: "HR Specialist",
      departmentId: departments.get("Human Resources")!,
      joiningDate: new Date("2022-06-01T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
  });

  const kabirEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      userId: itAdmin.id,
      employeeCode: "ACM-1003",
      fullName: "Kabir Singh",
      email: "kabir.it@acme.test",
      designation: "IT Operations Lead",
      departmentId: departments.get("IT Operations")!,
      joiningDate: new Date("2021-11-10T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
  });

  const vikramEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      userId: orgAdmin.id,
      employeeCode: "ACM-1004",
      fullName: "Vikram Malhotra",
      email: "vikram.admin@acme.test",
      designation: "VP of Operations",
      departmentId: departments.get("IT Operations")!,
      joiningDate: new Date("2021-01-15T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
  });

  const rohanEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      userId: employeeUser.id,
      employeeCode: "ACM-1005",
      fullName: "Rohan Verma",
      email: "rohan.verma@acme.test",
      designation: "Backend Engineer",
      departmentId: departments.get("Engineering")!,
      managerId: priyaEmp.id,
      joiningDate: new Date("2023-04-10T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
  });

  // Flagship Offboarding Employee: Rahul Mehta
  const rahulEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      employeeCode: "ACM-1006",
      fullName: "Rahul Mehta",
      email: "rahul.mehta@acme.test",
      designation: "Senior Software Engineer",
      departmentId: departments.get("Engineering")!,
      managerId: priyaEmp.id,
      joiningDate: new Date("2022-08-01T00:00:00Z"),
      exitDate: new Date("2026-12-20T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.OFFBOARDING,
    },
  });

  const arjunEmp = await prisma.employee.create({
    data: {
      organizationId: org.id,
      employeeCode: "ACM-1007",
      fullName: "Arjun Sharma",
      email: "arjun.sharma@acme.test",
      designation: "Frontend Developer",
      departmentId: departments.get("Engineering")!,
      managerId: priyaEmp.id,
      buddyId: rohanEmp.id,
      joiningDate: new Date("2026-12-22T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.PRE_BOARDING,
    },
  });

  const additionalEmployees = [
    {
      employeeCode: "ACM-1008",
      fullName: "Ananya Iyer",
      email: "ananya.iyer@acme.test",
      designation: "Product Designer",
      department: "Product",
      managerId: priyaEmp.id,
      joiningDate: new Date("2024-02-12T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
    {
      employeeCode: "ACM-1009",
      fullName: "Siddharth Rao",
      email: "siddharth.rao@acme.test",
      designation: "Product Manager",
      department: "Product",
      joiningDate: new Date("2023-09-04T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
    {
      employeeCode: "ACM-1010",
      fullName: "Meera Krishnan",
      email: "meera.krishnan@acme.test",
      designation: "Financial Controller",
      department: "Finance",
      joiningDate: new Date("2022-05-18T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ACTIVE,
    },
    {
      employeeCode: "ACM-1011",
      fullName: "Devansh Patel",
      email: "devansh.patel@acme.test",
      designation: "Site Reliability Engineer",
      department: "Engineering",
      managerId: priyaEmp.id,
      buddyId: rohanEmp.id,
      joiningDate: new Date("2026-12-10T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.ONBOARDING,
    },
    {
      employeeCode: "ACM-1012",
      fullName: "Kavita Joshi",
      email: "kavita.joshi@acme.test",
      designation: "IT Security Analyst",
      department: "IT Operations",
      managerId: kabirEmp.id,
      joiningDate: new Date("2023-01-20T00:00:00Z"),
      exitDate: new Date("2026-11-30T00:00:00Z"),
      lifecycleStatus: LifecycleStatus.OFFBOARDED,
    },
  ];

  for (const emp of additionalEmployees) {
    await prisma.employee.create({
      data: {
        organizationId: org.id,
        employeeCode: emp.employeeCode,
        fullName: emp.fullName,
        email: emp.email,
        designation: emp.designation,
        departmentId: departments.get(emp.department)!,
        managerId: emp.managerId,
        buddyId: emp.buddyId,
        joiningDate: emp.joiningDate,
        exitDate: emp.exitDate,
        lifecycleStatus: emp.lifecycleStatus,
      },
    });
  }

  // 5. Integrations (all SANDBOX initially until live test credentials are connected)
  const integrationDefs: Array<{
    provider: IntegrationProvider;
    displayName: string;
    metadata: Prisma.InputJsonValue;
  }> = [
    {
      provider: IntegrationProvider.GITHUB,
      displayName: "GitHub Organization (Sandbox)",
      metadata: { mode: "sandbox", orgSlug: "acme-tech-demo" },
    },
    {
      provider: IntegrationProvider.GOOGLE_DRIVE,
      displayName: "Google Drive (Sandbox)",
      metadata: { mode: "sandbox", rootFolder: "Acme Shared Drive" },
    },
    {
      provider: IntegrationProvider.GOOGLE_DOCS,
      displayName: "Google Docs (Sandbox)",
      metadata: { mode: "sandbox", templateFolder: "HR & IT Reports" },
    },
    {
      provider: IntegrationProvider.DISCORD,
      displayName: "Discord Engineering Server (Sandbox)",
      metadata: { mode: "sandbox", guildName: "Acme Technologies" },
    },
    {
      provider: IntegrationProvider.GOOGLE_WORKSPACE,
      displayName: "Google Workspace (Sandbox)",
      metadata: { mode: "sandbox", domain: "acme.test" },
    },
    {
      provider: IntegrationProvider.SLACK,
      displayName: "Slack Workspace (Sandbox)",
      metadata: { mode: "sandbox", workspace: "acme-hq" },
    },
    {
      provider: IntegrationProvider.JIRA,
      displayName: "Jira Cloud (Sandbox)",
      metadata: { mode: "sandbox", site: "acme-eng.atlassian.net" },
    },
  ];

  const integrationMap = new Map<IntegrationProvider, string>();
  for (const def of integrationDefs) {
    const created = await prisma.integration.create({
      data: {
        organizationId: org.id,
        provider: def.provider,
        displayName: def.displayName,
        connectionStatus: ConnectionStatus.SANDBOX_ONLY,
        executionMode: ExecutionMode.SANDBOX,
        configurationMetadata: def.metadata,
      },
    });
    integrationMap.set(def.provider, created.id);
  }

  // 6. Applications
  const appDefs = [
    {
      name: "GitHub",
      provider: IntegrationProvider.GITHUB,
      description: "Source code repositories and CI/CD workflows",
      riskLevel: RiskLevel.CRITICAL,
      ownerDepartment: "Engineering",
    },
    {
      name: "Google Drive",
      provider: IntegrationProvider.GOOGLE_DRIVE,
      description: "Company documents, architecture specs, and shared folders",
      riskLevel: RiskLevel.HIGH,
      ownerDepartment: "IT Operations",
    },
    {
      name: "Google Docs",
      provider: IntegrationProvider.GOOGLE_DOCS,
      description: "Onboarding guides and verified offboarding audit reports",
      riskLevel: RiskLevel.MEDIUM,
      ownerDepartment: "Human Resources",
    },
    {
      name: "Discord",
      provider: IntegrationProvider.DISCORD,
      description: "Internal engineering community and incident notifications",
      riskLevel: RiskLevel.LOW,
      ownerDepartment: "Engineering",
    },
    {
      name: "Slack",
      provider: IntegrationProvider.SLACK,
      description: "Primary company messaging and channel collaboration",
      riskLevel: RiskLevel.MEDIUM,
      ownerDepartment: "IT Operations",
    },
    {
      name: "Jira",
      provider: IntegrationProvider.JIRA,
      description: "Sprint planning, bug tracking, and release management",
      riskLevel: RiskLevel.MEDIUM,
      ownerDepartment: "Engineering",
    },
    {
      name: "Figma",
      provider: null,
      description: "Product design, wireframes, and design system libraries",
      riskLevel: RiskLevel.LOW,
      ownerDepartment: "Product",
    },
    {
      name: "Notion",
      provider: null,
      description: "Internal wiki, RFCs, and team runbooks",
      riskLevel: RiskLevel.MEDIUM,
      ownerDepartment: "Product",
    },
  ];

  const appMap = new Map<string, string>();
  for (const app of appDefs) {
    const created = await prisma.application.create({
      data: {
        organizationId: org.id,
        integrationId: app.provider ? integrationMap.get(app.provider) : undefined,
        name: app.name,
        description: app.description,
        riskLevel: app.riskLevel,
        ownerDepartment: app.ownerDepartment,
      },
    });
    appMap.set(app.name, created.id);
  }

  // 7. Subscriptions & License Assignments
  const renewalDate = new Date("2027-03-01T00:00:00Z");

  const figmaSub = await prisma.subscription.create({
    data: {
      organizationId: org.id,
      applicationId: appMap.get("Figma")!,
      planName: "Figma Organization",
      totalSeats: 15,
      costPerSeat: new Prisma.Decimal("45.00"),
      currency: "USD",
      billingCycle: "MONTHLY",
      renewalDate,
    },
  });

  const slackSub = await prisma.subscription.create({
    data: {
      organizationId: org.id,
      applicationId: appMap.get("Slack")!,
      planName: "Slack Business+",
      totalSeats: 25,
      costPerSeat: new Prisma.Decimal("12.50"),
      currency: "USD",
      billingCycle: "MONTHLY",
      renewalDate,
    },
  });

  const jiraSub = await prisma.subscription.create({
    data: {
      organizationId: org.id,
      applicationId: appMap.get("Jira")!,
      planName: "Jira Standard",
      totalSeats: 20,
      costPerSeat: new Prisma.Decimal("8.15"),
      currency: "USD",
      billingCycle: "MONTHLY",
      renewalDate,
    },
  });

  // License assignments (including Rahul Mehta's Figma & Slack licenses)
  await prisma.licenseAssignment.createMany({
    data: [
      { subscriptionId: figmaSub.id, employeeId: rahulEmp.id, status: LicenseStatus.ACTIVE },
      { subscriptionId: slackSub.id, employeeId: rahulEmp.id, status: LicenseStatus.ACTIVE },
      { subscriptionId: slackSub.id, employeeId: rohanEmp.id, status: LicenseStatus.ACTIVE },
      { subscriptionId: jiraSub.id, employeeId: rohanEmp.id, status: LicenseStatus.ACTIVE },
      { subscriptionId: slackSub.id, employeeId: priyaEmp.id, status: LicenseStatus.ACTIVE },
      { subscriptionId: jiraSub.id, employeeId: priyaEmp.id, status: LicenseStatus.ACTIVE },
    ],
  });

  // 8. Hardware Assets (including Rahul Mehta's laptop)
  await prisma.hardwareAsset.createMany({
    data: [
      {
        organizationId: org.id,
        assetTag: "ACM-HW-0042",
        name: 'MacBook Pro 16" M3 Pro',
        assetType: "LAPTOP",
        serialNumber: "C02ZM1A2MD6R",
        assignedEmployeeId: rahulEmp.id,
        status: HardwareStatus.ASSIGNED,
        assignedAt: new Date("2024-01-15T00:00:00Z"),
      },
      {
        organizationId: org.id,
        assetTag: "ACM-HW-0038",
        name: 'MacBook Pro 14" M3',
        assetType: "LAPTOP",
        serialNumber: "C02YL9B4MD6T",
        assignedEmployeeId: rohanEmp.id,
        status: HardwareStatus.ASSIGNED,
        assignedAt: new Date("2023-04-12T00:00:00Z"),
      },
      {
        organizationId: org.id,
        assetTag: "ACM-HW-0055",
        name: "Dell UltraSharp 27 4K Monitor",
        assetType: "MONITOR",
        serialNumber: "DL-27U-88412",
        status: HardwareStatus.AVAILABLE,
      },
    ],
  });

  // 9. Employee Access Records (including Rahul Mehta's flagship digital footprint)
  await prisma.employeeAccess.createMany({
    data: [
      // Rahul Mehta (OFFBOARDING flagship demo)
      {
        employeeId: rahulEmp.id,
        applicationId: appMap.get("GitHub")!,
        externalAccountId: "sandbox-gh-rahulmehta",
        externalResourceId: "acme-tech-demo/acme-backend-api",
        resourceName: "acme-backend-api",
        permissionLevel: "ADMIN",
      },
      {
        employeeId: rahulEmp.id,
        applicationId: appMap.get("GitHub")!,
        externalAccountId: "sandbox-gh-rahulmehta",
        externalResourceId: "acme-tech-demo/acme-internal-tools",
        resourceName: "acme-internal-tools",
        permissionLevel: "WRITE",
      },
      {
        employeeId: rahulEmp.id,
        applicationId: appMap.get("Google Drive")!,
        externalAccountId: "rahul.mehta@acme.test",
        externalResourceId: "sandbox-gdrive-proj-docs",
        resourceName: "Project Documentation",
        permissionLevel: "EDITOR",
      },
      {
        employeeId: rahulEmp.id,
        applicationId: appMap.get("Google Drive")!,
        externalAccountId: "rahul.mehta@acme.test",
        externalResourceId: "sandbox-gdrive-arch-docs",
        resourceName: "Architecture Documents",
        permissionLevel: "OWNER",
      },
      {
        employeeId: rahulEmp.id,
        applicationId: appMap.get("Discord")!,
        externalAccountId: "sandbox-discord-rahul#4421",
        externalResourceId: "role-engineering",
        resourceName: "Engineering",
        permissionLevel: "ROLE_MEMBER",
      },
      // Rohan Verma (ACTIVE)
      {
        employeeId: rohanEmp.id,
        applicationId: appMap.get("GitHub")!,
        externalAccountId: "sandbox-gh-rohanverma",
        externalResourceId: "acme-tech-demo/acme-backend-api",
        resourceName: "acme-backend-api",
        permissionLevel: "WRITE",
      },
      {
        employeeId: rohanEmp.id,
        applicationId: appMap.get("Discord")!,
        externalAccountId: "sandbox-discord-rohan#1082",
        externalResourceId: "role-engineering",
        resourceName: "Engineering",
        permissionLevel: "ROLE_MEMBER",
      },
      // Priya Nair (ACTIVE Manager)
      {
        employeeId: priyaEmp.id,
        applicationId: appMap.get("GitHub")!,
        externalAccountId: "sandbox-gh-priyanair",
        externalResourceId: "acme-tech-demo/acme-backend-api",
        resourceName: "acme-backend-api",
        permissionLevel: "ADMIN",
      },
    ],
  });

  // 10. Flagship Draft Offboarding Workflow for Rahul Mehta (all PENDING, SANDBOX, unexecuted)
  const offboardingWorkflow = await prisma.lifecycleWorkflow.create({
    data: {
      organizationId: org.id,
      employeeId: rahulEmp.id,
      workflowType: WorkflowType.OFFBOARDING,
      status: WorkflowStatus.DRAFT,
      initiatedById: hrAdmin.id,
      riskLevel: RiskLevel.HIGH,
      aiSummary:
        "Draft offboarding workflow seeded for Rahul Mehta. Awaiting blast-radius scan, manager/IT approval, and MCP execution.",
    },
  });

  const draftActions = [
    {
      title: "Remove GitHub access to acme-backend-api",
      description: "Revoke ADMIN collaborator access from acme-backend-api repository.",
      actionType: "REVOKE_ACCESS",
      provider: IntegrationProvider.GITHUB,
      toolName: "github_remove_collaborator",
      sequenceOrder: 1,
      riskLevel: RiskLevel.CRITICAL,
      idempotencyKey: `offboard-${rahulEmp.id}-github-backend-api`,
      inputPayload: {
        repository: "acme-backend-api",
        externalAccountId: "sandbox-gh-rahulmehta",
      },
    },
    {
      title: "Remove GitHub access to acme-internal-tools",
      description: "Revoke WRITE collaborator access from acme-internal-tools repository.",
      actionType: "REVOKE_ACCESS",
      provider: IntegrationProvider.GITHUB,
      toolName: "github_remove_collaborator",
      sequenceOrder: 2,
      riskLevel: RiskLevel.HIGH,
      idempotencyKey: `offboard-${rahulEmp.id}-github-internal-tools`,
      inputPayload: {
        repository: "acme-internal-tools",
        externalAccountId: "sandbox-gh-rahulmehta",
      },
    },
    {
      title: "Transfer ownership of Architecture Documents & revoke Drive access",
      description:
        "Transfer ownership of Architecture Documents to manager Priya Nair and revoke direct Drive permissions for Project Documentation.",
      actionType: "TRANSFER_AND_REVOKE_DRIVE",
      provider: IntegrationProvider.GOOGLE_DRIVE,
      toolName: "gdrive_revoke_permission",
      sequenceOrder: 3,
      riskLevel: RiskLevel.HIGH,
      idempotencyKey: `offboard-${rahulEmp.id}-gdrive-docs`,
      inputPayload: {
        resources: ["Architecture Documents", "Project Documentation"],
        transferToEmail: "priya.manager@acme.test",
      },
    },
    {
      title: "Remove Discord Engineering role",
      description: "Remove Engineering server role from Rahul Mehta's Discord account.",
      actionType: "REMOVE_ROLE",
      provider: IntegrationProvider.DISCORD,
      toolName: "discord_remove_role",
      sequenceOrder: 4,
      riskLevel: RiskLevel.LOW,
      idempotencyKey: `offboard-${rahulEmp.id}-discord-role`,
      inputPayload: {
        roleName: "Engineering",
        externalAccountId: "sandbox-discord-rahul#4421",
      },
    },
    {
      title: "Reclaim Figma and Slack licenses",
      description: "Mark Figma Organization and Slack Business+ seats as reclaimed.",
      actionType: "RECLAIM_LICENSE",
      provider: IntegrationProvider.SLACK,
      toolName: "sandbox_reclaim_licenses",
      sequenceOrder: 5,
      riskLevel: RiskLevel.LOW,
      idempotencyKey: `offboard-${rahulEmp.id}-reclaim-licenses`,
      inputPayload: {
        applications: ["Figma", "Slack"],
      },
    },
    {
      title: "Initiate hardware return for MacBook Pro 16\" M3 Pro",
      description: "Flag asset ACM-HW-0042 for return verification by IT Operations.",
      actionType: "HARDWARE_RETURN",
      provider: null,
      toolName: "hardware_mark_return_pending",
      sequenceOrder: 6,
      riskLevel: RiskLevel.MEDIUM,
      idempotencyKey: `offboard-${rahulEmp.id}-hardware-return`,
      inputPayload: {
        assetTag: "ACM-HW-0042",
      },
    },
  ];

  for (const act of draftActions) {
    await prisma.workflowAction.create({
      data: {
        workflowId: offboardingWorkflow.id,
        title: act.title,
        description: act.description,
        actionType: act.actionType,
        provider: act.provider,
        toolName: act.toolName,
        executionMode: ExecutionMode.SANDBOX,
        inputPayload: act.inputPayload,
        sequenceOrder: act.sequenceOrder,
        riskLevel: act.riskLevel,
        status: ActionStatus.PENDING,
        idempotencyKey: act.idempotencyKey,
      },
    });
  }

  // 11. Knowledge Base Policy Documents
  await prisma.knowledgeDocument.createMany({
    data: [
      {
        organizationId: org.id,
        title: "Employee Onboarding Policy",
        category: "Onboarding",
        content:
          "All new hires must receive baseline identity, communication, and role-appropriate repository access prior to day one. Access bundles are recommended by AI and must be approved by the hiring manager and IT Admin.",
        source: "HR-POL-001",
        audienceRole: null,
      },
      {
        organizationId: org.id,
        title: "Employee Offboarding Policy",
        category: "Offboarding",
        content:
          "Upon resignation or termination notice, HR initiates an offboarding workflow. All critical production and source code access must be revoked on the exit date, verified independently, and documented in an offboarding report.",
        source: "SEC-POL-002",
        audienceRole: null,
      },
      {
        organizationId: org.id,
        title: "Least-Privilege Access Policy",
        category: "Access Governance",
        content:
          "Employees are granted only the minimum permissions required for their current role. Role changes trigger an access review to remove legacy privileges.",
        source: "SEC-POL-003",
        audienceRole: null,
      },
      {
        organizationId: org.id,
        title: "Temporary Access Policy",
        category: "Access Governance",
        content:
          "Elevated or cross-team permissions may be requested on a time-bound basis (e.g., 24 hours, 7 days). All temporary grants require manager approval and expire automatically.",
        source: "SEC-POL-004",
        audienceRole: UserRole.EMPLOYEE,
      },
      {
        organizationId: org.id,
        title: "Hardware Return Policy",
        category: "IT Assets",
        content:
          "Company laptops, monitors, and security keys must be returned to IT Operations within 5 business days of the employee exit date. Unreturned hardware blocks final offboarding closure.",
        source: "IT-POL-005",
        audienceRole: null,
      },
      {
        organizationId: org.id,
        title: "Document Ownership Transfer Policy",
        category: "Knowledge Continuity",
        content:
          "Before revoking Google Drive permissions for an exiting employee, ownership of shared project and architecture documents must be transferred to their direct manager or designated successor.",
        source: "IT-POL-006",
        audienceRole: UserRole.MANAGER,
      },
    ],
  });

  // 12. Initial Append-Only Audit Log
  await prisma.auditLog.create({
    data: {
      organizationId: org.id,
      actorId: hrAdmin.id,
      actorType: "USER",
      action: "WORKFLOW_DRAFT_CREATED",
      entityType: "LifecycleWorkflow",
      entityId: offboardingWorkflow.id,
      executionMode: ExecutionMode.SANDBOX,
      metadata: {
        employeeCode: rahulEmp.employeeCode,
        employeeName: rahulEmp.fullName,
        workflowType: WorkflowType.OFFBOARDING,
        note: "Seeded draft offboarding workflow for Phase 1 demonstration",
      },
    },
  });

  await seedPrivacyDemo(org.id);

  console.log("Seed completed successfully for Acme Technologies.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
