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
    <div className="space-y-5 sm:space-y-6">
      <section className="relative isolate overflow-hidden rounded-2xl bg-[#0b1227] px-5 py-6 text-white shadow-[0_24px_60px_-38px_rgba(15,23,42,.72)] sm:px-7 sm:py-7 lg:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_82%_18%,rgba(93,82,255,.3),transparent_42%),radial-gradient(ellipse_at_68%_110%,rgba(45,212,191,.1),transparent_42%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-20 [background-image:linear-gradient(rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:linear-gradient(100deg,transparent,black_45%,transparent)]" />
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,.8fr)]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-100">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_10px_rgba(94,234,212,.8)]" />
              {user?.organizationName} <span className="text-white/30">/</span> {overviewQuery.data?.scope} view
            </div>
            <h1 className="mt-4 max-w-2xl text-2xl font-semibold leading-tight tracking-[-0.035em] text-white sm:text-3xl lg:text-[2.15rem]">
              People, access, and transitions in view.
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
              A live operations overview for employee changes, approvals, and connected tools.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {(user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN") && (
                <Link to="/offboarding" className="inline-flex items-center rounded-lg bg-indigo-500 px-3.5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:-translate-y-0.5 hover:bg-indigo-400">
                  Review offboarding <span aria-hidden="true" className="ml-2">→</span>
                </Link>
              )}
              <Link to="/copilot" className="inline-flex items-center rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-white/30 hover:bg-white/10">
                Ask AI Copilot
              </Link>
            </div>
          </div>
          <div className="relative rounded-xl border border-white/10 bg-slate-950/25 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-slate-400">Employee lifecycle</p><p className="mt-1 text-xs text-slate-300">A shared path from hire to transition</p></div>
              <span className="rounded-md border border-teal-300/20 bg-teal-300/10 px-2 py-1 text-[9px] font-semibold tracking-wide text-teal-200">LIVE OVERVIEW</span>
            </div>
            <div className="relative mt-5 grid grid-cols-4 gap-2">
              <div aria-hidden="true" className="absolute left-[12%] right-[12%] top-3 h-px bg-gradient-to-r from-indigo-400/20 via-indigo-300/70 to-teal-300/30" />
              {[
                { label: "Pre-board", value: metrics?.upcomingHires ?? 0, tone: "bg-slate-500" },
                { label: "Onboard", value: metrics?.onboardingEmployees ?? 0, tone: "bg-sky-400" },
                { label: "Active", value: metrics?.activeEmployees ?? 0, tone: "bg-indigo-300" },
                { label: "Transition", value: metrics?.offboardingEmployees ?? 0, tone: "bg-amber-300" },
              ].map((stage) => (
                <div key={stage.label} className="relative min-w-0 text-center">
                  <span className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full border-[5px] border-[#15203b] ${stage.tone} shadow-[0_0_16px_rgba(129,140,248,.22)]`} />
                  <p className="mt-2 text-lg font-semibold tabular-nums text-white">{stage.value}</p>
                  <p className="truncate text-[9px] font-medium text-slate-400 sm:text-[10px]">{stage.label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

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
                <div className="font-medium text-slate-800">{int.provider.replace(/_/g, " ")}</div>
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
