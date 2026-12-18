import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Radar, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { EmptyState, PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { governanceApi } from "../services/platformService";

export function RiskIntelligencePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [severity, setSeverity] = useState("");

  const risksQuery = useQuery({
    queryKey: ["risks", severity],
    queryFn: () => governanceApi.listRisks({ severity: severity || undefined }),
  });

  const scanMutation = useMutation({
    mutationFn: governanceApi.scanRisks,
    onSuccess: (res) => {
      toast.success(`Risk scan completed: ${res.findings.length} findings`);
      void queryClient.invalidateQueries({ queryKey: ["risks"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Scan failed"),
  });

  const resolveMutation = useMutation({
    mutationFn: governanceApi.resolveRisk,
    onSuccess: () => {
      toast.success("Finding marked resolved");
      void queryClient.invalidateQueries({ queryKey: ["risks"] });
    },
  });

  if (risksQuery.isLoading) return <PageSkeleton />;

  const findings = (risksQuery.data ?? []) as Array<any>;
  const canManage = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN" || user?.role === "HR_ADMIN";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Access Risk Intelligence
          </h1>
          <p className="text-xs text-slate-500">
            Detects orphaned offboarding access, expired temporary grants, unreturned hardware, and license waste
          </p>
        </div>

        <div className="flex gap-2">
          <select
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
          >
            <option value="">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>

          {canManage && (
            <button
              type="button"
              disabled={scanMutation.isPending}
              onClick={() => scanMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
            >
              <Radar className="h-3.5 w-3.5" />
              {scanMutation.isPending ? "Scanning..." : "Run Risk Scan"}
            </button>
          )}
        </div>
      </div>

      {findings.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No risk findings recorded"
          description="Click Run Risk Scan to evaluate current access grants, hardware, and license assignments."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Finding</th>
                <th className="px-4 py-3 font-medium">Employee</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {findings.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3">
                    <StatusBadge value={f.severity} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{f.title}</div>
                    <div className="text-slate-500">{f.detectionReason}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{f.employee?.fullName ?? "—"}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                    {f.evidenceSource}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge value={f.status} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {f.status === "OPEN" && (user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN") && (
                      <button
                        type="button"
                        onClick={() => resolveMutation.mutate(f.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                        Resolve
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
