import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CheckSquare,
  CreditCard,
  ShieldAlert,
  UserCheck,
  UserMinus,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MetricCard } from "../components/ui/MetricCard";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { fetchDashboardOverview, fetchEmployees } from "../services/employeeService";
import { fetchIntegrations } from "../services/integrationService";
import { approvalsApi, governanceApi } from "../services/platformService";

export function DashboardPage() {
  const { user } = useAuth();

  const overviewQuery = useQuery({
    queryKey: ["dashboard", "overview", user?.id],
    queryFn: fetchDashboardOverview,
  });

  const integrationsQuery = useQuery({
    queryKey: ["integrations", user?.organizationId],
    queryFn: fetchIntegrations,
  });

  const approvalsQuery = useQuery({
    queryKey: ["approvals", "PENDING", user?.id],
    queryFn: () => approvalsApi.list("PENDING"),
    enabled: user?.role !== "EMPLOYEE",
  });

  const risksQuery = useQuery({
    queryKey: ["risks", user?.organizationId],
    queryFn: () => governanceApi.listRisks({ status: "OPEN" }),
    enabled: user?.role !== "EMPLOYEE",
  });

  const offboardingQuery = useQuery({
    queryKey: ["employees", "offboarding", user?.id],
    queryFn: () => fetchEmployees({ lifecycleStatus: "OFFBOARDING", limit: 5 }),
  });

  if (overviewQuery.isLoading) {
    return <PageSkeleton />;
  }

  const metrics = overviewQuery.data?.metrics;
  const lifecycleChartData = metrics
    ? [
        { stage: "Pre-boarding", count: metrics.upcomingHires },
        { stage: "Onboarding", count: metrics.onboardingEmployees },
        { stage: "Active", count: metrics.activeEmployees },
        { stage: "Offboarding", count: metrics.offboardingEmployees },
      ]
    : [];

  const monthlySavingsUsd = metrics?.potentialMonthlyLicenseSavings?.USD ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">
            Workspace Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {user?.organizationName} • Scope: {overviewQuery.data?.scope} • Live PostgreSQL metrics
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {(user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN") && (
            <Link
              to="/offboarding"
              className="rounded-lg bg-indigo-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            >
              Open Offboarding Console
            </Link>
          )}
          <Link
            to="/copilot"
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Ask AI Copilot
          </Link>
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <MetricCard
          label="Total Employees"
          value={metrics?.totalEmployees ?? 0}
          hint={`${metrics?.activeEmployees ?? 0} active`}
          icon={Users}
          tone="indigo"
        />
        <MetricCard
          label="Active Offboarding"
          value={metrics?.offboardingEmployees ?? 0}
          hint={`${metrics?.onboardingEmployees ?? 0} onboarding`}
          icon={UserMinus}
          tone="amber"
        />
        <MetricCard
          label="Pending Approvals"
          value={metrics?.pendingApprovals ?? 0}
          hint="Manager & IT sign-offs"
          icon={CheckSquare}
          tone="rose"
        />
        <MetricCard
          label="Est. Monthly Savings"
          value={`$${monthlySavingsUsd.toFixed(2)}`}
          hint="Reclaimable offboarding seats"
          icon={CreditCard}
          tone="emerald"
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Employee Lifecycle Distribution
              </h2>
              <p className="text-xs text-slate-500">Live counts from employee directory</p>
            </div>
            <UserCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="h-60 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={lifecycleChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 12, fill: "#64748b" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Integration Health</h2>
            <Link to="/integrations" className="text-xs text-indigo-600 hover:underline">
              Manage
            </Link>
          </div>
          <div className="space-y-2">
            {(integrationsQuery.data ?? []).slice(0, 6).map((int) => (
              <div
                key={int.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <div className="font-medium text-slate-800">{int.provider}</div>
                  <div className="text-[11px] text-slate-500">{int.executionMode}</div>
                </div>
                <StatusBadge value={int.connectionStatus} />
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Upcoming Departures</h2>
            <Link to="/offboarding" className="text-xs text-indigo-600 hover:underline">
              Console
            </Link>
          </div>
          {(offboardingQuery.data?.employees ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">No employees currently in offboarding.</p>
          ) : (
            <div className="space-y-2">
              {offboardingQuery.data?.employees.map((emp) => (
                <Link
                  key={emp.id}
                  to={`/employees/${emp.id}`}
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs hover:border-indigo-200"
                >
                  <div>
                    <div className="font-medium text-slate-900">{emp.fullName}</div>
                    <div className="text-slate-500">{emp.designation}</div>
                  </div>
                  <StatusBadge value={emp.lifecycleStatus} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Pending Approvals</h2>
            <Link to="/approvals" className="text-xs text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {user?.role === "EMPLOYEE" ? (
            <p className="text-xs text-slate-500">
              Submit temporary access requests from the Access Requests page.
            </p>
          ) : (approvalsQuery.data ?? []).length === 0 ? (
            <p className="text-xs text-slate-500">No pending approvals in your queue.</p>
          ) : (
            <div className="space-y-2">
              {(approvalsQuery.data ?? []).slice(0, 4).map((ap: any) => (
                <Link
                  key={ap.id}
                  to="/approvals"
                  className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs hover:border-indigo-200"
                >
                  <div>
                    <div className="font-medium text-slate-900">
                      {ap.workflow?.employee?.fullName ?? ap.accessRequest?.employee?.fullName}
                    </div>
                    <div className="text-slate-500">Requires {ap.requiredRole}</div>
                  </div>
                  <StatusBadge value={ap.status} />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Activity className="h-4 w-4 text-slate-400" />
              Recent Audit Activity
            </h2>
            {user?.role !== "EMPLOYEE" && (
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-500" />
                {(risksQuery.data ?? []).length} open risks
              </span>
            )}
          </div>
          <div className="space-y-2">
            {(overviewQuery.data?.recentAuditActivity ?? []).slice(0, 5).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-2.5 py-2 text-xs"
              >
                <div className="truncate pr-2">
                  <div className="font-medium text-slate-800 truncate">{log.action}</div>
                  <div className="text-[11px] text-slate-400">
                    {log.entityType} • {new Date(log.createdAt).toLocaleTimeString()}
                  </div>
                </div>
                {log.executionMode && <StatusBadge value={log.executionMode} />}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
