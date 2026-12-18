import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CheckSquare, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState, PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { approvalsApi } from "../services/platformService";

export function ApprovalsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [commentsById, setCommentsById] = useState<Record<string, string>>({});

  const approvalsQuery = useQuery({
    queryKey: ["approvals", statusFilter, user?.id],
    queryFn: () => approvalsApi.list(statusFilter || undefined),
  });

  const decideMutation = useMutation({
    mutationFn: async ({
      id,
      decision,
    }: {
      id: string;
      decision: "approve" | "reject";
    }) => {
      const comments = commentsById[id];
      return decision === "approve"
        ? approvalsApi.approve(id, comments)
        : approvalsApi.reject(id, comments);
    },
    onSuccess: (_data, vars) => {
      toast.success(`Request ${vars.decision === "approve" ? "approved" : "rejected"}`);
      void queryClient.invalidateQueries({ queryKey: ["approvals"] });
      void queryClient.invalidateQueries({ queryKey: ["workflow"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error?.message ?? "Decision failed");
    },
  });

  if (approvalsQuery.isLoading) return <PageSkeleton />;

  const approvals = (approvalsQuery.data ?? []) as Array<any>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Approval Queue</h1>
          <p className="text-xs text-slate-500">
            Human-in-the-loop sign-offs bound to canonical action plan hashes
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
        >
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
          <option value="">All</option>
        </select>
      </div>

      {approvals.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No approvals found"
          description="No approval records match the selected status filter for your role."
        />
      ) : (
        <div className="space-y-3">
          {approvals.map((ap) => {
            const targetEmployee =
              ap.workflow?.employee ?? ap.accessRequest?.employee;
            const canDecide =
              ap.status === "PENDING" &&
              (user?.role === ap.requiredRole || user?.role === "ORG_ADMIN");

            return (
              <div
                key={ap.id}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {ap.workflow
                          ? `${ap.workflow.workflowType} — ${targetEmployee?.fullName}`
                          : `Access Request — ${targetEmployee?.fullName}`}
                      </span>
                      <StatusBadge value={ap.status} />
                      <StatusBadge value={ap.requiredRole} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Requested by {ap.requestedBy?.fullName} ({ap.requestedBy?.role}) •{" "}
                      {new Date(ap.createdAt).toLocaleString()}
                    </p>
                    {ap.accessRequest && (
                      <p className="mt-1 text-xs text-slate-700">
                        {ap.accessRequest.application?.name}: {ap.accessRequest.resourceName} (
                        {ap.accessRequest.requestedPermission}, {ap.accessRequest.duration}) —{" "}
                        {ap.accessRequest.justification}
                      </p>
                    )}
                    {ap.approvedPlanHash && (
                      <p className="mt-1 font-mono text-[11px] text-slate-400">
                        Plan Hash: {ap.approvedPlanHash.slice(0, 16)}...
                      </p>
                    )}
                  </div>

                  {ap.workflow && (
                    <Link
                      to={`/offboarding?workflowId=${ap.workflow.id}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Inspect Plan
                    </Link>
                  )}
                </div>

                {canDecide && (
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <input
                      type="text"
                      value={commentsById[ap.id] ?? ""}
                      onChange={(e) =>
                        setCommentsById((prev) => ({ ...prev, [ap.id]: e.target.value }))
                      }
                      placeholder="Optional review comments..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={decideMutation.isPending}
                      onClick={() => decideMutation.mutate({ id: ap.id, decision: "reject" })}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={decideMutation.isPending}
                      onClick={() => decideMutation.mutate({ id: ap.id, decision: "approve" })}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
