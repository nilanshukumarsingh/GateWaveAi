import "dotenv/config";
import {
  AccessStatus,
  ActionStatus,
  ExecutionMode,
  HardwareStatus,
  IntegrationProvider,
  LicenseStatus,
  LifecycleStatus,
  PrismaClient,
  RiskLevel,
  WorkflowStatus,
  WorkflowType,
} from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const org = await prisma.organization.findUnique({
    where: { slug: "acme-technologies" },
  });
  if (!org) throw new Error("Acme Technologies not found");

  const hrAdmin = await prisma.user.findFirst({
    where: { organizationId: org.id, role: "HR_ADMIN" },
  });
  if (!hrAdmin) throw new Error("HR Admin not found");

  const ananya = await prisma.employee.findFirst({
    where: { organizationId: org.id, employeeCode: "ACM-1008" },
  });
  const siddharth = await prisma.employee.findFirst({
    where: { organizationId: org.id, employeeCode: "ACM-1009" },
  });
  const devansh = await prisma.employee.findFirst({
    where: { organizationId: org.id, employeeCode: "ACM-1011" },
  });

  const gdriveApp = await prisma.application.findFirst({
    where: { organizationId: org.id, name: "Google Drive" },
  });
  const figmaApp = await prisma.application.findFirst({
    where: { organizationId: org.id, name: "Figma" },
  });
  const jiraApp = await prisma.application.findFirst({
    where: { organizationId: org.id, name: "Jira" },
  });
  const figmaSub = await prisma.subscription.findFirst({
    where: { organizationId: org.id, planName: "Figma Organization" },
  });
  const slackSub = await prisma.subscription.findFirst({
    where: { organizationId: org.id, planName: "Slack Business+" },
  });

  // 1. Add second Offboarding Scenario: Ananya Iyer (Product Designer)
  if (ananya) {
    await prisma.employee.update({
      where: { id: ananya.id },
      data: {
        lifecycleStatus: LifecycleStatus.OFFBOARDING,
        exitDate: new Date("2026-12-28T00:00:00Z"),
      },
    });

    if (gdriveApp) {
      const existingDrive = await prisma.employeeAccess.findFirst({
        where: { employeeId: ananya.id, applicationId: gdriveApp.id, resourceName: "Design System v4" },
      });
      if (!existingDrive) {
        await prisma.employeeAccess.create({
          data: {
            employeeId: ananya.id,
            applicationId: gdriveApp.id,
            externalAccountId: ananya.email,
            externalResourceId: "sandbox-gdrive-design-v4",
            resourceName: "Design System v4",
            permissionLevel: "OWNER",
            status: AccessStatus.ACTIVE,
          },
        });
      }
    }

    if (figmaApp) {
      const existingFigma = await prisma.employeeAccess.findFirst({
        where: { employeeId: ananya.id, applicationId: figmaApp.id, resourceName: "Acme Brand Library" },
      });
      if (!existingFigma) {
        await prisma.employeeAccess.create({
          data: {
            employeeId: ananya.id,
            applicationId: figmaApp.id,
            externalAccountId: ananya.email,
            externalResourceId: "sandbox-figma-brand-lib",
            resourceName: "Acme Brand Library",
            permissionLevel: "EDITOR",
            status: AccessStatus.ACTIVE,
          },
        });
      }
    }

    if (figmaSub) {
      const existingLic = await prisma.licenseAssignment.findFirst({
        where: { subscriptionId: figmaSub.id, employeeId: ananya.id, status: LicenseStatus.ACTIVE },
      });
      if (!existingLic) {
        await prisma.licenseAssignment.create({
          data: { subscriptionId: figmaSub.id, employeeId: ananya.id, status: LicenseStatus.ACTIVE },
        });
      }
    }

    const existingHw = await prisma.hardwareAsset.findFirst({
      where: { organizationId: org.id, assetTag: "ACM-HW-0061" },
    });
    if (!existingHw) {
      await prisma.hardwareAsset.create({
        data: {
          organizationId: org.id,
          assetTag: "ACM-HW-0061",
          name: 'MacBook Air 15" M3',
          assetType: "LAPTOP",
          serialNumber: "C02AN9M3AIR1",
          assignedEmployeeId: ananya.id,
          status: HardwareStatus.ASSIGNED,
          assignedAt: new Date("2024-02-15T00:00:00Z"),
        },
      });
    }

    const existingWf = await prisma.lifecycleWorkflow.findFirst({
      where: { employeeId: ananya.id, workflowType: WorkflowType.OFFBOARDING },
    });
    if (!existingWf) {
      const wf = await prisma.lifecycleWorkflow.create({
        data: {
          organizationId: org.id,
          employeeId: ananya.id,
          workflowType: WorkflowType.OFFBOARDING,
          status: WorkflowStatus.DRAFT,
          initiatedById: hrAdmin.id,
          riskLevel: RiskLevel.MEDIUM,
          riskScore: 45,
          aiSummary:
            "Ananya Iyer (Product Designer) holds OWNER access on Design System v4, Figma Organization seat, and MacBook Air ACM-HW-0061.",
        },
      });

      await prisma.workflowAction.createMany({
        data: [
          {
            workflowId: wf.id,
            title: "Transfer ownership of Design System v4",
            description: "Transfer Drive folder ownership to Priya Nair before revoking access.",
            actionType: "MCP_TOOL",
            provider: IntegrationProvider.GOOGLE_DRIVE,
            toolName: "sandbox_transfer_document_ownership",
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: { fileId: "sandbox-gdrive-design-v4", newOwnerEmail: "priya.manager@acme.test" },
            sequenceOrder: 1,
            riskLevel: RiskLevel.HIGH,
            status: ActionStatus.PENDING,
            idempotencyKey: `offboard-${ananya.id}-transfer-design-v4`,
          },
          {
            workflowId: wf.id,
            title: "Reclaim Figma Organization license",
            description: "Reclaim Figma seat ($45/mo) for internal reallocation.",
            actionType: "MCP_TOOL",
            provider: IntegrationProvider.SLACK,
            toolName: "sandbox_reclaim_license",
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: { employeeEmail: ananya.email, application: "Figma" },
            sequenceOrder: 2,
            riskLevel: RiskLevel.LOW,
            status: ActionStatus.PENDING,
            idempotencyKey: `offboard-${ananya.id}-reclaim-figma`,
          },
        ],
      });
    }
  }

  // 2. Add Onboarding Workflow + Checklist Tasks for Devansh Patel
  if (devansh) {
    const existingOnb = await prisma.lifecycleWorkflow.findFirst({
      where: { employeeId: devansh.id, workflowType: WorkflowType.ONBOARDING },
    });
    if (!existingOnb) {
      const wf = await prisma.lifecycleWorkflow.create({
        data: {
          organizationId: org.id,
          employeeId: devansh.id,
          workflowType: WorkflowType.ONBOARDING,
          status: WorkflowStatus.DRAFT,
          initiatedById: hrAdmin.id,
          riskLevel: RiskLevel.LOW,
          aiSummary: "Least-privilege SRE onboarding bundle for Devansh Patel (Engineering).",
          aiAnalysis: {
            source: "DETERMINISTIC_DEMO",
            applications: [
              { applicationName: "GitHub", permissionLevel: "PULL", reason: "Infrastructure repo read access" },
              { applicationName: "Slack", permissionLevel: "MEMBER", reason: "On-call & engineering channels" },
              { applicationName: "Jira", permissionLevel: "USER", reason: "Incident & sprint tracking" },
            ],
          },
        },
      });

      await prisma.onboardingTask.createMany({
        data: [
          {
            organizationId: org.id,
            employeeId: devansh.id,
            workflowId: wf.id,
            title: "Complete SSO & MFA enrollment",
            milestone: "DAY_1",
            isCompleted: true,
            completedAt: new Date(),
          },
          {
            organizationId: org.id,
            employeeId: devansh.id,
            workflowId: wf.id,
            title: "Review Least-Privilege Access Policy (SEC-POL-003)",
            milestone: "DAY_1",
            isCompleted: false,
          },
          {
            organizationId: org.id,
            employeeId: devansh.id,
            workflowId: wf.id,
            title: "Shadow production incident runbook with buddy Rohan Verma",
            milestone: "DAY_30",
            isCompleted: false,
          },
          {
            organizationId: org.id,
            employeeId: devansh.id,
            workflowId: wf.id,
            title: "90-day SRE access review with Priya Nair",
            milestone: "DAY_90",
            isCompleted: false,
          },
        ],
      });
    }
  }

  // 3. Add a Pending Temporary Access Request + Approvals for Siddharth Rao
  if (siddharth && jiraApp) {
    const existingReq = await prisma.accessRequest.findFirst({
      where: { employeeId: siddharth.id, applicationId: jiraApp.id },
    });
    if (!existingReq) {
      const req = await prisma.accessRequest.create({
        data: {
          employeeId: siddharth.id,
          applicationId: jiraApp.id,
          resourceName: "Release Engineering Board",
          requestedPermission: "ADMIN",
          justification: "Q4 release freeze coordination across Engineering & Product.",
          duration: "7 days",
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          status: "PENDING",
          aiEvaluation: {
            source: "DETERMINISTIC_DEMO",
            isExcessive: true,
            summary:
              "ADMIN permission on Jira may exceed least-privilege guidelines; consider time-bound WRITE access instead.",
          },
        },
      });

      await prisma.approval.create({
        data: {
          accessRequestId: req.id,
          requestedById: hrAdmin.id,
          requiredRole: "IT_ADMIN",
          status: "PENDING",
        },
      });
    }
  }

  // 4. Add a Slack license for Siddharth so SaaS utilization looks richer
  if (siddharth && slackSub) {
    const existing = await prisma.licenseAssignment.findFirst({
      where: { subscriptionId: slackSub.id, employeeId: siddharth.id, status: LicenseStatus.ACTIVE },
    });
    if (!existing) {
      await prisma.licenseAssignment.create({
        data: { subscriptionId: slackSub.id, employeeId: siddharth.id, status: LicenseStatus.ACTIVE },
      });
    }
  }

  // 5. Add full Offboarding Demonstration Scenario for Rohan Verma (ACM-1005)
  const rohan = await prisma.employee.findFirst({
    where: { organizationId: org.id, employeeCode: "ACM-1005" },
  });
  if (rohan) {
    await prisma.employee.update({
      where: { id: rohan.id },
      data: {
        lifecycleStatus: LifecycleStatus.OFFBOARDING,
        exitDate: new Date("2026-12-26T00:00:00Z"),
      },
    });

    if (gdriveApp) {
      const existingDrive = await prisma.employeeAccess.findFirst({
        where: { employeeId: rohan.id, applicationId: gdriveApp.id, resourceName: "Backend Runbooks" },
      });
      if (!existingDrive) {
        await prisma.employeeAccess.create({
          data: {
            employeeId: rohan.id,
            applicationId: gdriveApp.id,
            externalAccountId: rohan.email,
            externalResourceId: "sandbox-gdrive-backend-runbooks",
            resourceName: "Backend Runbooks",
            permissionLevel: "OWNER",
            status: AccessStatus.ACTIVE,
          },
        });
      }
    }

    const existingRohanWf = await prisma.lifecycleWorkflow.findFirst({
      where: { employeeId: rohan.id, workflowType: WorkflowType.OFFBOARDING },
    });
    if (!existingRohanWf) {
      const wf = await prisma.lifecycleWorkflow.create({
        data: {
          organizationId: org.id,
          employeeId: rohan.id,
          workflowType: WorkflowType.OFFBOARDING,
          status: WorkflowStatus.DRAFT,
          initiatedById: hrAdmin.id,
          riskLevel: RiskLevel.HIGH,
          aiSummary:
            "Draft offboarding workflow for Rohan Verma (Backend Engineer). Includes GitHub acme-backend-api, Backend Runbooks Drive ownership, Discord Engineering role, MacBook Pro ACM-HW-0038, and Slack/Jira seats.",
        },
      });

      await prisma.workflowAction.createMany({
        data: [
          {
            workflowId: wf.id,
            title: "Transfer ownership of Backend Runbooks",
            description: "Transfer Drive ownership to manager Priya Nair before revoking access.",
            actionType: "MCP_TOOL",
            provider: IntegrationProvider.GOOGLE_DRIVE,
            toolName: "sandbox_transfer_document_ownership",
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: {
              fileId: "sandbox-gdrive-backend-runbooks",
              newOwnerEmail: "priya.manager@acme.test",
            },
            sequenceOrder: 1,
            riskLevel: RiskLevel.HIGH,
            status: ActionStatus.PENDING,
            idempotencyKey: `offboard-${rohan.id}-transfer-runbooks`,
          },
          {
            workflowId: wf.id,
            title: "Revoke GitHub access to acme-backend-api",
            description: "Remove WRITE collaborator access from acme-backend-api.",
            actionType: "MCP_TOOL",
            provider: IntegrationProvider.GITHUB,
            toolName: "sandbox_revoke_oauth_grant",
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: { email: rohan.email, grantId: "gh-acme-backend-api" },
            sequenceOrder: 2,
            riskLevel: RiskLevel.CRITICAL,
            status: ActionStatus.PENDING,
            idempotencyKey: `offboard-${rohan.id}-revoke-gh`,
          },
          {
            workflowId: wf.id,
            title: "Remove Discord Engineering role",
            description: "Remove Engineering role from Rohan Verma's Discord account.",
            actionType: "MCP_TOOL",
            provider: IntegrationProvider.DISCORD,
            toolName: "sandbox_revoke_oauth_grant",
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: { email: rohan.email, grantId: "discord-Engineering" },
            sequenceOrder: 3,
            riskLevel: RiskLevel.LOW,
            status: ActionStatus.PENDING,
            idempotencyKey: `offboard-${rohan.id}-revoke-discord`,
          },
          {
            workflowId: wf.id,
            title: "Reclaim Slack & Jira licenses",
            description: "Reclaim Slack Business+ and Jira Standard seats.",
            actionType: "MCP_TOOL",
            provider: IntegrationProvider.SLACK,
            toolName: "sandbox_reclaim_license",
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: { employeeEmail: rohan.email, application: "Slack" },
            sequenceOrder: 4,
            riskLevel: RiskLevel.LOW,
            status: ActionStatus.PENDING,
            idempotencyKey: `offboard-${rohan.id}-reclaim-slack`,
          },
          {
            workflowId: wf.id,
            title: 'Verify physical return of MacBook Pro 14" M3 (ACM-HW-0038)',
            description: "IT Operations must confirm physical laptop return.",
            actionType: "MANUAL_REVIEW",
            provider: null,
            toolName: null,
            executionMode: ExecutionMode.SANDBOX,
            inputPayload: { assetTag: "ACM-HW-0038" },
            sequenceOrder: 5,
            riskLevel: RiskLevel.MEDIUM,
            status: ActionStatus.MANUAL_REVIEW,
            idempotencyKey: `offboard-${rohan.id}-hw-return`,
          },
        ],
      });
    }
  }

  console.log("Extra demo data seeded successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
