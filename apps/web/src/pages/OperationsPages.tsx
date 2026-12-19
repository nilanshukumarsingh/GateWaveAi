import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Clock3, RefreshCw, Save, ShieldAlert, ShieldCheck, UserCog } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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

function PolicyNumberField({ label, hint, value, min, max, disabled, onChange }: {
  label: string; hint: string; value: number; min: number; max: number; disabled: boolean; onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-5 border-b border-slate-100 py-4 last:border-0">
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-800">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">{hint}</span>
      </span>
      <input
        type="number"
        min={min}
        max={max}
        step={1}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="w-24 shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-500"
      />
    </label>
  );
}

export function OrgSettingsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ["org", "governance-settings"],
    queryFn: governanceApi.getGovernanceSettings,
  });
  const [policy, setPolicy] = useState({
    defaultGrantDurationHours: 168,
    maxTemporaryGrantDays: 90,
    highRiskMaxDurationHours: 8,
    approvalWindowDays: 30,
  });
  const canEditPolicy = user?.role === "ORG_ADMIN";
  useEffect(() => {
    if (settingsQuery.data?.settings) {
      const { defaultGrantDurationHours, maxTemporaryGrantDays, highRiskMaxDurationHours, approvalWindowDays } = settingsQuery.data.settings;
      setPolicy({ defaultGrantDurationHours, maxTemporaryGrantDays, highRiskMaxDurationHours, approvalWindowDays });
    }
  }, [settingsQuery.data]);

  const savePolicyMutation = useMutation({
    mutationFn: governanceApi.updateGovernanceSettings,
    onSuccess: (result) => {
      toast.success("Access governance policy saved");
      queryClient.setQueryData(["org", "governance-settings"], result);
      void queryClient.invalidateQueries({ queryKey: ["org", "governance-settings"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Could not save policy"),
  });

  const updatePolicy = (key: keyof typeof policy, value: string) => {
    setPolicy((current) => ({ ...current, [key]: Number(value) }));
  };

  const resetMutation = useMutation({
    mutationFn: governanceApi.resetSandbox,
    onSuccess: (res) => toast.success(res.message),
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Reset failed"),
  });

  const isPolicyValid =
    Object.values(policy).every((value) => Number.isInteger(value)) &&
    policy.defaultGrantDurationHours >= 1 && policy.defaultGrantDurationHours <= policy.maxTemporaryGrantDays * 24 &&
    policy.maxTemporaryGrantDays >= 1 && policy.maxTemporaryGrantDays <= 90 &&
    policy.highRiskMaxDurationHours >= 1 && policy.highRiskMaxDurationHours <= 24 &&
    policy.approvalWindowDays >= 1 && policy.approvalWindowDays <= 30;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Control plane</p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Organization settings</h1>
        <p className="mt-1 text-sm text-slate-500">Set guardrails that are applied to every temporary access request in {user?.organizationName}.</p>
      </header>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-start gap-3">
            <span className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600"><Clock3 className="h-5 w-5" /></span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Temporary access policy</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">Applied by the API at request creation and checked again before provisioning.</p>
            </div>
          </div>
          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">ENFORCED</span>
        </div>

        {settingsQuery.isError && <p className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">Could not load organization policy. Refresh before editing.</p>}
        <div className="mt-1 divide-y divide-slate-100">
          <PolicyNumberField label="Default grant duration (hours)" hint="Pre-filled for new requests. Requesters can choose a shorter or longer duration within policy." value={policy.defaultGrantDurationHours} min={1} max={2160} disabled={!canEditPolicy || settingsQuery.isLoading} onChange={(v) => updatePolicy("defaultGrantDurationHours", v)} />
          <PolicyNumberField label="Maximum temporary access (days)" hint="Hard ceiling for any grant, from 1 to 90 days." value={policy.maxTemporaryGrantDays} min={1} max={90} disabled={!canEditPolicy || settingsQuery.isLoading} onChange={(v) => updatePolicy("maxTemporaryGrantDays", v)} />
          <PolicyNumberField label="High-risk access maximum (hours)" hint="Shorter ceiling for ADMIN permissions or applications marked HIGH or CRITICAL (1–24 hours)." value={policy.highRiskMaxDurationHours} min={1} max={24} disabled={!canEditPolicy || settingsQuery.isLoading} onChange={(v) => updatePolicy("highRiskMaxDurationHours", v)} />
          <PolicyNumberField label="Approval request window (days)" hint="Unapproved requests expire after this many days (1–30). Grant time starts only after provisioning." value={policy.approvalWindowDays} min={1} max={30} disabled={!canEditPolicy || settingsQuery.isLoading} onChange={(v) => updatePolicy("approvalWindowDays", v)} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">{canEditPolicy ? "Changes are logged to the organization audit trail." : "Only an organization admin can change these settings."}</p>
          {canEditPolicy && <button type="button" disabled={savePolicyMutation.isPending || settingsQuery.isLoading || settingsQuery.isError || !isPolicyValid} onClick={() => savePolicyMutation.mutate(policy)} className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"><Save className="h-3.5 w-3.5" />{savePolicyMutation.isPending ? "Saving policy…" : "Save policy"}</button>}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950"><ShieldCheck className="h-4 w-4" />Dual control stays on</div>
          <p className="mt-2 text-xs leading-5 text-emerald-900/80">A requester cannot approve their own access. Manager and IT approvals require two different people. This safeguard cannot be disabled in settings.</p>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><ShieldAlert className="h-4 w-4 text-indigo-600" />Next strategic control: AI and service identities</div>
          <p className="mt-2 text-xs leading-5 text-slate-600">The next product phase should give each automation and AI agent its own owner, scope, credential expiry, delegation boundary, and auditable shutdown path. This is a roadmap item; it is not yet enforced by GateWeave.</p>
        </section>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
        <span className="font-medium text-slate-700">{user?.organizationName}</span><span className="mx-2 text-slate-300">•</span>Organization slug: {user?.organizationSlug}
      </div>

      {import.meta.env.DEV && (
        <div className="border-t border-slate-200 pt-4">
          <button type="button" disabled={resetMutation.isPending} onClick={() => resetMutation.mutate()} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 cursor-pointer"><RefreshCw className="h-3.5 w-3.5" />Reset Fictional Sandbox State (Dev Only)</button>
        </div>
      )}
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
