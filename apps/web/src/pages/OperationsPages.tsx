import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, RefreshCw, ShieldCheck, UserCog } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { fetchDepartments, fetchEmployees } from "../services/employeeService";
import { governanceApi, workflowsApi } from "../services/platformService";

export function DepartmentsPage() {
  const query = useQuery({ queryKey: ["departments"], queryFn: fetchDepartments });
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-slate-900">Departments</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(query.data ?? []).map((d) => (
          <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold text-slate-900 text-sm">
              <Building2 className="h-4 w-4 text-indigo-600" />
              {d.name}
            </div>
            <p className="text-xs text-slate-500">{d.description ?? "Organization department"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ApplicationsPage() {
  const query = useQuery({ queryKey: ["applications"], queryFn: governanceApi.listApplications });
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-slate-900">Application Inventory</h1>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Application</th>
              <th className="px-4 py-3 font-medium">Owner Dept</th>
              <th className="px-4 py-3 font-medium">Risk</th>
              <th className="px-4 py-3 font-medium">Integration</th>
              <th className="px-4 py-3 font-medium">Grants</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(query.data ?? []).map((app: any) => (
              <tr key={app.id}>
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900">{app.name}</div>
                  <div className="text-slate-500">{app.description}</div>
                </td>
                <td className="px-4 py-3 text-slate-700">{app.ownerDepartment ?? "—"}</td>
                <td className="px-4 py-3"><StatusBadge value={app.riskLevel} /></td>
                <td className="px-4 py-3">
                  {app.integration ? <StatusBadge value={app.integration.connectionStatus} /> : "Internal"}
                </td>
                <td className="px-4 py-3 text-slate-700">{app._count?.employeeAccess ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function RoleTransitionsPage() {
  const queryClient = useQueryClient();
  const [employeeId, setEmployeeId] = useState("");
  const [newDepartmentId, setNewDepartmentId] = useState("");
  const [newDesignation, setNewDesignation] = useState("");

  const employeesQuery = useQuery({
    queryKey: ["employees", "role-trans"],
    queryFn: () => fetchEmployees({ limit: 50 }),
  });
  const deptsQuery = useQuery({ queryKey: ["departments"], queryFn: fetchDepartments });
  const workflowsQuery = useQuery({
    queryKey: ["workflows", "ROLE_CHANGE"],
    queryFn: () => workflowsApi.list({ workflowType: "ROLE_CHANGE" }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      workflowsApi.initiateRoleTransition(employeeId, { newDesignation, newDepartmentId }),
    onSuccess: () => {
      toast.success("Role transition access plan generated");
      void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Failed"),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Employee Role Transitions</h1>
        <p className="text-xs text-slate-500">
          Compare current privileges against target role requirements while preserving baseline access
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid gap-3 sm:grid-cols-4 rounded-xl border border-slate-200 bg-white p-4"
      >
        <select
          required
          value={employeeId}
          onChange={(e) => setEmployeeId(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
        >
          <option value="">Select Employee...</option>
          {employeesQuery.data?.employees.map((e) => (
            <option key={e.id} value={e.id}>
              {e.fullName} ({e.department.name})
            </option>
          ))}
        </select>

        <select
          required
          value={newDepartmentId}
          onChange={(e) => setNewDepartmentId(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
        >
          <option value="">Target Department...</option>
          {deptsQuery.data?.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <input
          required
          placeholder="New Designation (e.g. Product Manager)"
          value={newDesignation}
          onChange={(e) => setNewDesignation(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
        />

        <button
          type="submit"
          disabled={createMutation.isPending}
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
        >
          <UserCog className="h-3.5 w-3.5" />
          Analyze Transition
        </button>
      </form>

      <div className="space-y-3">
        {(workflowsQuery.data ?? []).map((wf: any) => (
          <div key={wf.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">{wf.employee.fullName}</span>
              <StatusBadge value={wf.status} />
            </div>
            <p className="text-slate-600">{wf.aiSummary}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DependencyExplorerPage() {
  const employeesQuery = useQuery({
    queryKey: ["employees", "dep-explorer"],
    queryFn: () => fetchEmployees({ limit: 20 }),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Dependency Explorer</h1>
        <p className="text-xs text-slate-500">
          Inspect employee-to-application, document, hardware, and manager relationships
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {employeesQuery.data?.employees.map((emp) => (
          <Link
            key={emp.id}
            to={`/employees/${emp.id}`}
            className="rounded-xl border border-slate-200 bg-white p-4 hover:border-indigo-300 space-y-1.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">{emp.fullName}</span>
              <StatusBadge value={emp.lifecycleStatus} />
            </div>
            <div className="text-slate-500">
              {emp.designation} • {emp.department.name}
            </div>
            <div className="text-slate-400">Manager: {emp.manager?.fullName ?? "None"}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function OrgSettingsPage() {
  const { user } = useAuth();
  const resetMutation = useMutation({
    mutationFn: governanceApi.resetSandbox,
    onSuccess: (res) => toast.success(res.message),
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Reset failed"),
  });

  return (
    <div className="space-y-5 max-w-2xl">
      <h1 className="text-xl font-semibold text-slate-900">Organization Settings</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-indigo-600" />
          {user?.organizationName}
        </div>
        <p className="text-slate-500">Slug: {user?.organizationSlug}</p>
        {import.meta.env.DEV && (
          <div className="border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={resetMutation.isPending}
              onClick={() => resetMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset Fictional Sandbox State (Dev Only)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function UserRolesPage() {
  const queryClient = useQueryClient();
  const usersQuery = useQuery({ queryKey: ["org", "users"], queryFn: governanceApi.listUsers });

  const updateMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) =>
      governanceApi.updateUserRole(id, { role }),
    onSuccess: () => {
      toast.success("User role updated");
      void queryClient.invalidateQueries({ queryKey: ["org", "users"] });
    },
  });

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-semibold text-slate-900">User Roles & Access Control</h1>
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(usersQuery.data ?? []).map((u: any) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium text-slate-900">{u.fullName}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <select
                    value={u.role}
                    onChange={(e) => updateMutation.mutate({ id: u.id, role: e.target.value })}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    <option value="ORG_ADMIN">ORG_ADMIN</option>
                    <option value="HR_ADMIN">HR_ADMIN</option>
                    <option value="IT_ADMIN">IT_ADMIN</option>
                    <option value="MANAGER">MANAGER</option>
                    <option value="EMPLOYEE">EMPLOYEE</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={u.isActive ? "ACTIVE" : "DISABLED"} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
