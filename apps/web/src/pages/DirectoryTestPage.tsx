import { useMutation, useQuery } from "@tanstack/react-query";
import { Cable, LogOut, Radar, Search, ShieldCheck, Users } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import {
  fetchDashboardOverview,
  fetchDepartments,
  fetchEmployeeFootprint,
  fetchEmployees,
  scanEmployeeFootprint,
} from "../services/employeeService";

export function DirectoryTestPage() {
  const { user, logout } = useAuth();
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [lifecycleStatus, setLifecycleStatus] = useState("");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);

  const overviewQuery = useQuery({
    queryKey: ["dashboard", "overview", user?.id],
    queryFn: fetchDashboardOverview,
  });

  const departmentsQuery = useQuery({
    queryKey: ["departments", user?.organizationId],
    queryFn: fetchDepartments,
  });

  const employeesQuery = useQuery({
    queryKey: ["employees", user?.id, { search, departmentId, lifecycleStatus }],
    queryFn: () =>
      fetchEmployees({
        search: search || undefined,
        departmentId: departmentId || undefined,
        lifecycleStatus: lifecycleStatus || undefined,
        limit: 25,
      }),
  });

  const footprintQuery = useQuery({
    queryKey: ["employees", selectedEmployeeId, "footprint"],
    queryFn: () => fetchEmployeeFootprint(selectedEmployeeId!),
    enabled: Boolean(selectedEmployeeId),
  });

  const scanMutation = useMutation({
    mutationFn: (employeeId: string) => scanEmployeeFootprint(employeeId),
    onSuccess: (scan) => {
      toast.success(
        `Scan complete: ${scan.discoveredExternalResources.length} discovered, ${scan.discrepancies.length} discrepancies`
      );
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Footprint scan failed");
    },
  });

  const canScan =
    user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN" || user?.role === "IT_ADMIN";

  const handleLogout = async () => {
    await logout();
    toast.success("Signed out");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6 text-indigo-400" />
            <div>
              <h1 className="text-lg font-semibold text-white">
                GateWeave AI — Directory & Footprint Test View
              </h1>
              <p className="text-xs text-slate-400">
                {user?.organizationName} • Signed in as {user?.fullName} ({user?.role})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/integrations"
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/20"
            >
              <Cable className="h-3.5 w-3.5" />
              Integrations & MCP
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        {overviewQuery.data && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-400">Scope</div>
              <div className="mt-1 text-sm font-semibold text-indigo-300">
                {overviewQuery.data.scope}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-400">Employees</div>
              <div className="mt-1 text-xl font-semibold text-white">
                {overviewQuery.data.metrics.totalEmployees}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-400">Offboarding</div>
              <div className="mt-1 text-xl font-semibold text-amber-300">
                {overviewQuery.data.metrics.offboardingEmployees}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-400">Active Grants</div>
              <div className="mt-1 text-xl font-semibold text-white">
                {overviewQuery.data.metrics.recordedActiveAccessGrants}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="text-xs text-slate-400">Active Licenses</div>
              <div className="mt-1 text-xl font-semibold text-white">
                {overviewQuery.data.metrics.activeSoftwareLicenses}
              </div>
            </div>
          </section>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <section className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users className="h-4 w-4 text-indigo-400" />
                Employee Directory
              </h2>

              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="h-3.5 w-3.5 text-slate-500 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, email, code..."
                    className="rounded-lg border border-slate-700 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">All Departments</option>
                  {departmentsQuery.data?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>

                <select
                  value={lifecycleStatus}
                  onChange={(e) => setLifecycleStatus(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">All Statuses</option>
                  <option value="PRE_BOARDING">PRE_BOARDING</option>
                  <option value="ONBOARDING">ONBOARDING</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="OFFBOARDING">OFFBOARDING</option>
                  <option value="OFFBOARDED">OFFBOARDED</option>
                </select>
              </div>
            </div>

            {employeesQuery.isLoading ? (
              <p className="text-xs text-slate-400">Loading employees...</p>
            ) : employeesQuery.isError ? (
              <p className="text-xs text-rose-400">
                {employeesQuery.error instanceof Error
                  ? employeesQuery.error.message
                  : "Failed to load employees"}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Code</th>
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 pr-3">Department</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Footprint</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {employeesQuery.data?.employees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3 font-mono text-slate-400">{emp.employeeCode}</td>
                        <td className="py-2.5 pr-3">
                          <div className="font-medium text-white">{emp.fullName}</div>
                          <div className="text-slate-400">{emp.designation}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-slate-300">{emp.department.name}</td>
                        <td className="py-2.5 pr-3">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-200">
                            {emp.lifecycleStatus}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedEmployeeId(emp.id)}
                            className="rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/20 cursor-pointer"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-white">Digital Footprint</h2>
              {selectedEmployeeId && canScan && (
                <button
                  type="button"
                  disabled={scanMutation.isPending}
                  onClick={() => scanMutation.mutate(selectedEmployeeId)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                >
                  <Radar className="h-3 w-3" />
                  {scanMutation.isPending ? "Scanning..." : "Scan Footprint"}
                </button>
              )}
            </div>
            {!selectedEmployeeId ? (
              <p className="text-xs text-slate-400">
                Select an employee to inspect their recorded access grants, hardware, licenses, and
                workflow state.
              </p>
            ) : footprintQuery.isLoading ? (
              <p className="text-xs text-slate-400">Loading footprint...</p>
            ) : footprintQuery.isError ? (
              <p className="text-xs text-rose-400">
                {footprintQuery.error instanceof Error
                  ? footprintQuery.error.message
                  : "Unable to load footprint"}
              </p>
            ) : footprintQuery.data ? (
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-semibold text-white">
                    {footprintQuery.data.employee.fullName}
                  </div>
                  <div className="text-slate-400">
                    {footprintQuery.data.employee.employeeCode} •{" "}
                    {footprintQuery.data.employee.lifecycleStatus}
                  </div>
                </div>

                <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                  {footprintQuery.data.dataOriginNote}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">Active Grants</div>
                    <div className="text-sm font-semibold text-white">
                      {footprintQuery.data.summary.activeAccessGrants}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">High Risk</div>
                    <div className="text-sm font-semibold text-rose-300">
                      {footprintQuery.data.summary.highRiskAccessGrants}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">Hardware</div>
                    <div className="text-sm font-semibold text-white">
                      {footprintQuery.data.summary.assignedHardware}
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-950/70 p-2.5">
                    <div className="text-slate-400">Licenses</div>
                    <div className="text-sm font-semibold text-white">
                      {footprintQuery.data.summary.activeSoftwareLicenses}
                    </div>
                  </div>
                </div>

                <div>
                  <div className="font-medium text-slate-300 mb-1">Applications</div>
                  <ul className="space-y-1">
                    {footprintQuery.data.applicationAccess.map((grant) => (
                      <li
                        key={grant.id}
                        className="flex items-center justify-between rounded-md bg-slate-950/60 px-2.5 py-1.5"
                      >
                        <span>
                          {grant.applicationName} — {grant.resourceName}
                        </span>
                        <span className="text-[10px] text-indigo-300">{grant.dataSource}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
