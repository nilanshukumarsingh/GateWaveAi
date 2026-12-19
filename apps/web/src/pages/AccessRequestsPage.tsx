import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, KeyRound, Plus } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { governanceApi } from "../services/platformService";

export function AccessRequestsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const policyQuery = useQuery({
    queryKey: ["org", "governance-settings"],
    queryFn: governanceApi.getGovernanceSettings,
  });
  const query = useQuery({
    queryKey: ["access-requests", user?.id],
    queryFn: governanceApi.listAccessRequests,
    refetchInterval: 60_000,
  });
  const [durationCustomized, setDurationCustomized] = useState(false);
  const [form, setForm] = useState({
    applicationId: "",
    resourceName: "",
    requestedPermission: "WRITE",
    justification: "",
    duration: "7 days",
  });

  const defaultDuration = (hours?: number) => {
    if (!hours || !Number.isFinite(hours)) return "7 days";
    return hours >= 24 && hours % 24 === 0 ? `${hours / 24} days` : `${hours} hours`;
  };

  useEffect(() => {
    if (!durationCustomized && policyQuery.data?.settings?.defaultGrantDurationHours) {
      const currentApp = (query.data?.applications ?? []).find((app: any) => app.id === form.applicationId);
      const elevated = form.requestedPermission === "ADMIN" || ["HIGH", "CRITICAL"].includes(currentApp?.riskLevel);
      const configuredHours = elevated
        ? policyQuery.data.settings.highRiskMaxDurationHours
        : policyQuery.data.settings.defaultGrantDurationHours;
      setForm((current) => ({ ...current, duration: defaultDuration(configuredHours) }));
    }
  }, [durationCustomized, form.applicationId, form.requestedPermission, policyQuery.data, query.data?.applications]);

  const createMutation = useMutation({
    mutationFn: () => governanceApi.createAccessRequest(form),
    onSuccess: (res) => {
      toast.success(
        res.aiEvaluation?.isExcessive
          ? "Request submitted (AI flagged high-privilege warning)"
          : "Temporary access request submitted for approval"
      );
      setForm({
        applicationId: "",
        resourceName: "",
        requestedPermission: "WRITE",
        justification: "",
        duration: defaultDuration(policyQuery.data?.settings?.defaultGrantDurationHours),
      });
      setDurationCustomized(false);
      void queryClient.invalidateQueries({ queryKey: ["access-requests"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Failed"),
  });

  const provisionMutation = useMutation({
    mutationFn: governanceApi.provisionAccessRequest,
    onSuccess: () => {
      toast.success("Approved temporary access provisioned");
      void queryClient.invalidateQueries({ queryKey: ["access-requests"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Provisioning failed"),
  });

  const expireMutation = useMutation({
    mutationFn: governanceApi.processExpiredAccess,
    onSuccess: (res) => {
      if (res.expiredCount === 0) {
        toast.success("No expired temporary access requests found.");
      } else {
        toast.success(
          `Expired ${res.expiredCount} request(s); ${res.expiredGrantCount} sandbox grant(s) marked inactive.`
        );
      }
      void queryClient.invalidateQueries({ queryKey: ["access-requests"] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  if (query.isLoading) return <PageSkeleton />;

  const requests = (query.data?.requests ?? []) as Array<any>;
  const applications = (query.data?.applications ?? []) as Array<any>;
  const isItAdmin = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN";
  const selectedApplication = applications.find((app) => app.id === form.applicationId);
  const highRiskLimitHours = policyQuery.data?.settings?.highRiskMaxDurationHours ?? 8;
  const requestIsElevated = form.requestedPermission === "ADMIN" || ["HIGH", "CRITICAL"].includes(selectedApplication?.riskLevel);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Temporary Access Requests
          </h1>
          <p className="text-xs text-slate-500">
          Temporary access with AI policy evaluation, manager + IT approval, and automatic expiry
          </p>
        </div>

        {isItAdmin && (
          <button
            type="button"
            disabled={expireMutation.isPending}
            onClick={() => expireMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Clock className="h-3.5 w-3.5" />
            {expireMutation.isPending ? "Checking..." : "Run expiry check"}
          </button>
        )}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-xs leading-5 text-indigo-950">
        <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
        <p>
          <span className="font-semibold">Automatic expiry runs every minute while the API is online.</span>{" "}
          It closes expired requests and marks their grants inactive in GateWeave&apos;s sandbox ledger; it does not remove access from connected providers.
          {" "}<span className="font-medium">The requester cannot approve their own access, and manager and IT sign-offs require separate approvers.</span>
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <KeyRound className="h-4 w-4 text-indigo-600" />
            Request Temporary Access
          </h2>

          <select
            required
            value={form.applicationId}
            onChange={(e) => {
              const app = applications.find((item) => item.id === e.target.value);
              const elevated = form.requestedPermission === "ADMIN" || ["HIGH", "CRITICAL"].includes(app?.riskLevel);
              setForm((current) => ({
                ...current,
                applicationId: e.target.value,
                duration: elevated && !durationCustomized ? `${highRiskLimitHours} hours` : current.duration,
              }));
            }}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="">Select Application...</option>
            {applications.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name} ({app.riskLevel})
              </option>
            ))}
          </select>

          <input
            required
            placeholder="Resource (e.g. acme-backend-api)"
            value={form.resourceName}
            onChange={(e) => setForm({ ...form, resourceName: e.target.value })}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
          />

          <div className="grid grid-cols-2 gap-2">
            <select
              value={form.requestedPermission}
              onChange={(e) => {
                const elevated = e.target.value === "ADMIN" || ["HIGH", "CRITICAL"].includes(selectedApplication?.riskLevel);
                setForm((current) => ({
                  ...current,
                  requestedPermission: e.target.value,
                  duration: elevated && !durationCustomized ? `${highRiskLimitHours} hours` : current.duration,
                }));
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="READ">READ</option>
              <option value="WRITE">WRITE</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <input
              required
              placeholder="Duration (e.g. 7 days)"
              aria-label="Temporary access duration"
              title="Enter 1 hour to 90 days, such as 4 hours, 7 days, or 2 weeks."
              value={form.duration}
              onChange={(e) => { setDurationCustomized(true); setForm({ ...form, duration: e.target.value }); }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>
          <p className="-mt-1 text-[10px] leading-4 text-slate-500">Grant duration starts after IT provisions it. Unapproved requests expire after {policyQuery.data?.settings?.approvalWindowDays ?? 30} days.{requestIsElevated ? ` High-risk requests are capped at ${highRiskLimitHours} hours.` : ""}</p>

          <textarea
            required
            rows={3}
            placeholder="Business justification..."
            value={form.justification}
            onChange={(e) => setForm({ ...form, justification: e.target.value })}
            className="w-full rounded-lg border border-slate-200 p-3 text-xs"
          />

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            {createMutation.isPending ? "Evaluating..." : "Submit Request"}
          </button>
        </form>

        <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Resource</th>
                <th className="px-4 py-3 font-medium">AI Policy Check</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{r.employee.fullName}</div>
                    <div className="text-slate-500">{r.duration}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">
                      {r.application.name}: {r.resourceName}
                    </div>
                    <div className="text-slate-500">{r.requestedPermission}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 max-w-xs">
                    {r.aiEvaluation?.summary ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge value={r.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isItAdmin && r.status === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => provisionMutation.mutate(r.id)}
                        className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white cursor-pointer"
                      >
                        Provision
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
