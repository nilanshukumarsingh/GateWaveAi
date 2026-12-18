import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, KeyRound, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { governanceApi } from "../services/platformService";

export function AccessRequestsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    applicationId: "",
    resourceName: "",
    requestedPermission: "WRITE",
    justification: "",
    duration: "7 days",
  });

  const query = useQuery({
    queryKey: ["access-requests", user?.id],
    queryFn: governanceApi.listAccessRequests,
  });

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
        duration: "7 days",
      });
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
      toast.success(`Processed expired access (${res.expiredCount} revoked)`);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Temporary Access Requests
          </h1>
          <p className="text-xs text-slate-500">
            Time-bound self-service access with AI policy evaluation and Manager + IT approval
          </p>
        </div>

        {isItAdmin && (
          <button
            type="button"
            onClick={() => expireMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Clock className="h-3.5 w-3.5" />
            Process Expired Grants
          </button>
        )}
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
            onChange={(e) => setForm({ ...form, applicationId: e.target.value })}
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
              onChange={(e) => setForm({ ...form, requestedPermission: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="READ">READ</option>
              <option value="WRITE">WRITE</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <input
              required
              placeholder="Duration (e.g. 7 days)"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </div>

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
