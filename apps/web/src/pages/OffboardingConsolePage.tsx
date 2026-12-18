import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Background, Controls, ReactFlow, type Edge, type Node } from "@xyflow/react";
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Play,
  Printer,
  Radar,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { fetchEmployeeFootprint } from "../services/employeeService";
import { workflowsApi } from "../services/platformService";

export function OffboardingConsolePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [confirmExecuteOpen, setConfirmExecuteOpen] = useState(false);
  const [reportData, setReportData] = useState<Record<string, unknown> | null>(null);
  const [manualActionId, setManualActionId] = useState<string | null>(null);
  const [manualNotes, setManualNotes] = useState("");

  const workflowsQuery = useQuery({
    queryKey: ["workflows", "OFFBOARDING"],
    queryFn: () => workflowsApi.list({ workflowType: "OFFBOARDING" }),
  });

  const activeWorkflowId =
    searchParams.get("workflowId") ?? workflowsQuery.data?.[0]?.id ?? null;

  const detailQuery = useQuery({
    queryKey: ["workflow", activeWorkflowId],
    queryFn: () => workflowsApi.get(activeWorkflowId!),
    enabled: Boolean(activeWorkflowId),
    refetchInterval: (q) =>
      q.state.data?.status === "EXECUTING" ? 2000 : false,
  });

  const employeeId = detailQuery.data?.employeeId;
  const footprintQuery = useQuery({
    queryKey: ["employee", employeeId, "footprint"],
    queryFn: () => fetchEmployeeFootprint(employeeId!),
    enabled: Boolean(employeeId),
    staleTime: 60_000,
  });

  const invalidateWorkflow = () => {
    void queryClient.invalidateQueries({ queryKey: ["workflow", activeWorkflowId] });
    void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    void queryClient.invalidateQueries({ queryKey: ["approvals"] });
  };

  const scanMutation = useMutation({
    mutationFn: () => workflowsApi.scan(activeWorkflowId!),
    onMutate: () => {
      return toast.loading("Scanning digital footprint across connected & sandbox providers...");
    },
    onSuccess: (res, _vars, toastId) => {
      const discovered = res?.scan?.discoveredExternalResources?.length ?? 0;
      const recorded = res?.scan?.recordedResources?.length ?? 0;
      toast.success(
        `Footprint scanned: ${recorded} recorded, ${discovered} discovered`,
        { id: toastId }
      );
      invalidateWorkflow();
    },
    onError: (e: any, _vars, toastId) =>
      toast.error(e?.response?.data?.error?.message ?? e?.message ?? "Scan failed", { id: toastId }),
  });

  const planMutation = useMutation({
    mutationFn: () => workflowsApi.generatePlan(activeWorkflowId!),
    onMutate: () => {
      return toast.loading("Analyzing blast radius and generating remediation plan...");
    },
    onSuccess: (wfData, _vars, toastId) => {
      const actionCount = wfData?.actions?.length ?? 0;
      toast.success(
        `AI blast-radius plan ready (${actionCount} ordered actions)`,
        { id: toastId }
      );
      invalidateWorkflow();
    },
    onError: (e: any, _vars, toastId) =>
      toast.error(e?.response?.data?.error?.message ?? e?.message ?? "Plan generation failed", {
        id: toastId,
      }),
  });

  const submitMutation = useMutation({
    mutationFn: () => workflowsApi.submitForApproval(activeWorkflowId!),
    onMutate: () => toast.loading("Submitting plan for Manager and IT Admin approval..."),
    onSuccess: (_data, _vars, toastId) => {
      toast.success("Submitted for Manager and IT Admin approval", { id: toastId });
      invalidateWorkflow();
    },
    onError: (e: any, _vars, toastId) =>
      toast.error(e?.response?.data?.error?.message ?? e?.message ?? "Submission failed", {
        id: toastId,
      }),
  });

  const executeMutation = useMutation({
    mutationFn: () => workflowsApi.execute(activeWorkflowId!),
    onSuccess: () => {
      setConfirmExecuteOpen(false);
      toast.success("Approved offboarding actions executed and verified");
      invalidateWorkflow();
    },
    onError: (e: any) => {
      setConfirmExecuteOpen(false);
      toast.error(e?.response?.data?.error?.message ?? "Execution failed");
    },
  });

  const retryMutation = useMutation({
    mutationFn: (actionId: string) => workflowsApi.retryAction(activeWorkflowId!, actionId),
    onSuccess: () => {
      toast.success("Action retried");
      invalidateWorkflow();
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Retry failed"),
  });

  const verifyMutation = useMutation({
    mutationFn: (actionId: string) => workflowsApi.verifyAction(activeWorkflowId!, actionId),
    onSuccess: () => {
      toast.success("Verification rechecked");
      invalidateWorkflow();
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Verify failed"),
  });

  const manualMutation = useMutation({
    mutationFn: () =>
      workflowsApi.manualCompleteAction(activeWorkflowId!, manualActionId!, manualNotes),
    onSuccess: () => {
      toast.success("Manual completion recorded");
      setManualActionId(null);
      setManualNotes("");
      invalidateWorkflow();
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Failed"),
  });

  const reportMutation = useMutation({
    mutationFn: () => workflowsApi.getReport(activeWorkflowId!),
    onSuccess: (rep) => setReportData(rep),
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Report failed"),
  });

  const wf = detailQuery.data;
  const fp = footprintQuery.data;

  const { nodes, edges } = useMemo(() => {
    if (!wf || !fp) return { nodes: [] as Node[], edges: [] as Edge[] };
    const n: Node[] = [
      {
        id: "emp",
        position: { x: 220, y: 160 },
        data: { label: `${wf.employee.fullName} (${wf.employee.lifecycleStatus})` },
        style: {
          background: "#4f46e5",
          color: "#ffffff",
          border: "1px solid #4338ca",
          borderRadius: 10,
          fontSize: 12,
          fontWeight: 600,
          padding: 10,
        },
      },
    ];
    const e: Edge[] = [];

    if (wf.employee.manager) {
      n.push({
        id: "mgr",
        position: { x: 220, y: 20 },
        data: { label: `Manager: ${wf.employee.manager.fullName}` },
        style: {
          background: "#f8fafc",
          color: "#0f172a",
          border: "1px solid #cbd5e1",
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 500,
          padding: 8,
        },
      });
      e.push({ id: "e-mgr", source: "emp", target: "mgr", label: "Knowledge Transfer" });
    }

    fp.applicationAccess.forEach((g, idx) => {
      const nodeId = `app-${g.id}`;
      n.push({
        id: nodeId,
        position: { x: 20, y: 40 + idx * 65 },
        data: { label: `${g.applicationName}: ${g.resourceName} [${g.dataSource === "LIVE_INTEGRATION_EVIDENCE" ? "LIVE" : "SANDBOX"}]` },
        style: {
          background: g.riskLevel === "CRITICAL" ? "#fff1f2" : "#ffffff",
          color: g.riskLevel === "CRITICAL" ? "#881337" : "#0f172a",
          border: g.riskLevel === "CRITICAL" ? "1px solid #fda4af" : "1px solid #cbd5e1",
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 500,
          padding: 8,
          width: 210,
        },
      });
      e.push({ id: `e-${nodeId}`, source: "emp", target: nodeId, animated: g.accessStatus === "ACTIVE" });
    });

    fp.hardwareAssets.forEach((hw, idx) => {
      const nodeId = `hw-${hw.id}`;
      n.push({
        id: nodeId,
        position: { x: 430, y: 60 + idx * 70 },
        data: { label: `${hw.assetName} (${hw.assetTag})` },
        style: {
          background: "#fffbeb",
          color: "#78350f",
          border: "1px solid #fcd34d",
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 500,
          padding: 8,
        },
      });
      e.push({ id: `e-${nodeId}`, source: "emp", target: nodeId });
    });

    fp.softwareLicenses.forEach((lic, idx) => {
      const nodeId = `lic-${lic.id}`;
      n.push({
        id: nodeId,
        position: { x: 430, y: 180 + idx * 65 },
        data: { label: `License: ${lic.applicationName} ($${lic.costPerSeat}/${lic.billingCycle})` },
        style: {
          background: "#ecfdf5",
          color: "#064e3b",
          border: "1px solid #6ee7b7",
          borderRadius: 8,
          fontSize: 11,
          fontWeight: 500,
          padding: 8,
        },
      });
      e.push({ id: `e-${nodeId}`, source: "emp", target: nodeId });
    });

    return { nodes: n, edges: e };
  }, [wf, fp]);

  if (workflowsQuery.isLoading || (activeWorkflowId && detailQuery.isLoading)) {
    return <PageSkeleton />;
  }

  if (!wf) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No offboarding workflows found. Start offboarding from an employee profile.
      </div>
    );
  }

  const actions = (wf.actions ?? []) as Array<any>;
  const verifiedCount = actions.filter((a) => a.status === "VERIFIED" || a.status === "SKIPPED").length;
  const progressPct = actions.length > 0 ? Math.round((verifiedCount / actions.length) * 100) : 0;

  const managerApproval = wf.approvals?.find((a: any) => a.requiredRole === "MANAGER");
  const itApproval = wf.approvals?.find((a: any) => a.requiredRole === "IT_ADMIN");
  const allApproved =
    wf.approvals?.length > 0 && wf.approvals.every((a: any) => a.status === "APPROVED");

  const canManage = user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN" || user?.role === "IT_ADMIN";
  const canExecute = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN";
  const aiAnalysis = wf.aiAnalysis as Record<string, any> | null;

  const downloadJsonReport = () => {
    if (!reportData) return;
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `offboarding-report-${wf.employee.employeeCode}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold text-slate-900">
                Offboarding Console — {wf.employee.fullName}
              </h1>
              <StatusBadge value={wf.status} />
              {wf.riskLevel && <StatusBadge value={wf.riskLevel} />}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {wf.employee.designation} • {wf.employee.department.name} • Last Working Date:{" "}
              {wf.employee.exitDate ? new Date(wf.employee.exitDate).toLocaleDateString() : "TBD"}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {workflowsQuery.data && workflowsQuery.data.length > 1 && (
              <select
                value={activeWorkflowId ?? ""}
                onChange={(e) => setSearchParams({ workflowId: e.target.value })}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
              >
                {workflowsQuery.data.map((item: any) => (
                  <option key={item.id} value={item.id}>
                    {item.employee.fullName} ({item.status})
                  </option>
                ))}
              </select>
            )}

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-right">
              <div className="text-[10px] text-slate-500">Risk Score</div>
              <div className="text-sm font-semibold text-slate-900">
                {wf.riskScore ?? "—"}/100
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-right">
              <div className="text-[10px] text-slate-500">Verified</div>
              <div className="text-sm font-semibold text-indigo-700">{progressPct}%</div>
            </div>
          </div>
        </div>

        {/* 4-Stage Workflow Stepper + Progress Bar */}
        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2 text-[11px]">
            {[
              { step: "1. Scan Footprint", done: Boolean((wf.metadata as any)?.lastScanAt) },
              { step: "2. AI Blast-Radius", done: Boolean(aiAnalysis?.executiveSummary || aiAnalysis?.riskBreakdown?.length) },
              { step: "3. Dual Approval", done: allApproved },
              { step: "4. Execute & Verify", done: wf.status === "COMPLETED" },
            ].map((s) => (
              <div
                key={s.step}
                className={`rounded-lg border px-2.5 py-1.5 font-medium ${
                  s.done
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-50 text-slate-500"
                }`}
              >
                {s.step}
              </div>
            ))}
          </div>

          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500">Approvals:</span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">
                Manager: <StatusBadge value={managerApproval?.status ?? "NOT_SUBMITTED"} />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1">
                IT Admin: <StatusBadge value={itApproval?.status ?? "NOT_SUBMITTED"} />
              </span>
              {(wf.metadata as any)?.lastScanAt && (
                <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Scanned {new Date((wf.metadata as any).lastScanAt).toLocaleTimeString()}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 no-print">
              {canManage && (
                <>
                  <button
                    type="button"
                    disabled={scanMutation.isPending}
                    onClick={() => scanMutation.mutate()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    <Radar className={`h-3.5 w-3.5 text-indigo-600 ${scanMutation.isPending ? "animate-spin" : ""}`} />
                    {scanMutation.isPending ? "Scanning..." : "Scan Footprint"}
                  </button>
                  <button
                    type="button"
                    disabled={planMutation.isPending}
                    onClick={() => planMutation.mutate()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    <Sparkles className={`h-3.5 w-3.5 text-indigo-600 ${planMutation.isPending ? "animate-pulse" : ""}`} />
                    {planMutation.isPending ? "Generating Plan..." : "Generate AI Plan"}
                  </button>
                  <button
                    type="button"
                    disabled={submitMutation.isPending || actions.length === 0}
                    onClick={() => submitMutation.mutate()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitMutation.isPending ? "Submitting..." : "Submit for Approval"}
                  </button>
                </>
              )}
              {canExecute && (
                <button
                  type="button"
                  disabled={!allApproved || executeMutation.isPending}
                  onClick={() => setConfirmExecuteOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Execute Approved Plan
                </button>
              )}
              <button
                type="button"
                onClick={() => reportMutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <FileCheck2 className="h-3.5 w-3.5 text-emerald-600" />
                Generate Report
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Column Blast-Radius Workspace */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Digital Footprint */}
        <section className="lg:col-span-3 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-900">Digital Footprint</h2>
            <span className="text-[11px] text-slate-400" aria-live="polite">
              {footprintQuery.isLoading
                ? "Loading…"
                : footprintQuery.isError
                  ? "Unavailable"
                  : `${(fp?.applicationAccess.length ?? 0) + (fp?.hardwareAssets.length ?? 0) + (fp?.softwareLicenses.length ?? 0)} items`}
            </span>
          </div>
          <div className="space-y-2 text-xs">
            {fp?.applicationAccess.map((g) => (
              <div key={g.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-medium text-slate-900">{g.applicationName}</span>
                  <StatusBadge value={g.dataSource === "LIVE_INTEGRATION_EVIDENCE" ? "LIVE" : "SANDBOX"} />
                </div>
                <div className="mt-1 text-slate-600">{g.resourceName}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {g.permissionLevel} • {g.accessStatus}
                </div>
              </div>
            ))}
            {fp?.hardwareAssets.map((hw) => (
              <div key={hw.id} className="rounded-lg border border-amber-100 bg-amber-50/50 p-2.5">
                <div className="font-medium text-slate-900">{hw.assetName}</div>
                <div className="text-[11px] text-slate-500">
                  {hw.assetTag} • {hw.assignmentStatus}
                </div>
              </div>
            ))}
            {fp?.softwareLicenses.map((lic) => (
              <div key={lic.id} className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-2.5">
                <div className="font-medium text-slate-900">{lic.applicationName}</div>
                <div className="text-[11px] text-slate-500">
                  {lic.currency} {lic.costPerSeat}/{lic.billingCycle} • {lic.assignmentStatus}
                </div>
              </div>
            ))}
            {fp && fp.applicationAccess.length + fp.hardwareAssets.length + fp.softwareLicenses.length === 0 && (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs leading-relaxed text-slate-500">
                No footprint items are recorded yet. Use Scan Footprint above to refresh available assets.
              </div>
            )}
            {!fp && (
              footprintQuery.isError ? (
                <div className="rounded-lg border border-rose-100 bg-rose-50/70 px-3 py-4 text-center">
                  <p className="text-xs leading-relaxed text-rose-700">
                    Footprint details could not be loaded. Your workflow is still available.
                  </p>
                  <button
                    type="button"
                    onClick={() => void footprintQuery.refetch()}
                    className="mt-3 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Retry details
                  </button>
                </div>
              ) : (
                <div className="space-y-2" role="status" aria-live="polite">
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
                    <div className="mt-2 h-3 w-36 animate-pulse rounded bg-slate-200" />
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
                    <div className="mt-2 h-3 w-32 animate-pulse rounded bg-slate-200" />
                  </div>
                  <p className="px-1 text-[11px] text-slate-500">Loading employee footprint details…</p>
                </div>
              )
            )}
          </div>
        </section>

        {/* Center: Interactive Blast-Radius Graph */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-slate-900">Blast-Radius Dependency Graph</h2>
            <span className="text-[11px] text-slate-400">Interactive React Flow</span>
          </div>
          <div className="relative h-80 rounded-lg border border-slate-100 bg-slate-50">
            <ReactFlow nodes={nodes} edges={edges} fitView className="light">
              <Background />
              <Controls />
            </ReactFlow>
            {nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6 text-center text-xs text-slate-500">
                {footprintQuery.isLoading
                  ? "Loading connected accounts, devices, and licenses…"
                  : footprintQuery.isError
                    ? "Footprint details could not be loaded. Retry in Digital Footprint."
                    : "Scan the employee footprint to map connected accounts, devices, and licenses."}
              </div>
            )}
          </div>
        </section>

        {/* Right: AI Analysis */}
        <section className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">AI Blast-Radius Analysis</h2>
            {aiAnalysis?.source && <StatusBadge value={aiAnalysis.source} />}
          </div>

          <p className="text-xs leading-relaxed text-slate-600">
            {aiAnalysis?.executiveSummary ?? wf.aiSummary ?? "Run Generate AI Plan to compute risk analysis."}
          </p>

          {aiAnalysis?.riskBreakdown && (
            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700">Deterministic Risk Factors</div>
              {aiAnalysis.riskBreakdown.map((item: any, idx: number) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-xs"
                >
                  <span className="text-slate-700">{item.factor}</span>
                  <span className="font-mono font-semibold text-rose-600">+{item.points}</span>
                </div>
              ))}
            </div>
          )}

          {aiAnalysis?.unresolvedLimitations && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 space-y-1">
              <div className="font-semibold flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5" />
                Scope & Limitations
              </div>
              {aiAnalysis.unresolvedLimitations.map((lim: string, idx: number) => (
                <p key={idx}>• {lim}</p>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom: Ordered Execution Pipeline */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-900">
          Ordered Remediation & Verification Pipeline ({actions.length} actions)
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2.5 font-medium">#</th>
                <th className="px-3 py-2.5 font-medium">Action</th>
                <th className="px-3 py-2.5 font-medium">Provider</th>
                <th className="px-3 py-2.5 font-medium">Mode</th>
                <th className="px-3 py-2.5 font-medium">Risk</th>
                <th className="px-3 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5 font-medium">Evidence</th>
                <th className="px-3 py-2.5 text-right font-medium">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {actions.map((act) => (
                <tr key={act.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-3 font-mono text-slate-500">{act.sequenceOrder}</td>
                  <td className="px-3 py-3">
                    <div className="font-medium text-slate-900">{act.title}</div>
                    <div className="text-[11px] text-slate-500">{act.toolName ?? "Manual Task"}</div>
                    {act.errorMessage && (
                      <div className="mt-1 text-[11px] text-rose-600">{act.errorMessage}</div>
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-700">{act.provider ?? "INTERNAL"}</td>
                  <td className="px-3 py-3">
                    <StatusBadge value={act.executionMode} />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge value={act.riskLevel} />
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge value={act.status} />
                  </td>
                  <td className="px-3 py-3 text-[11px] text-slate-500">
                    {act.verificationEvidence
                      ? act.verificationEvidence.observedState
                      : act.manualCompletionEvidence
                        ? `Manual: ${act.manualCompletionEvidence.completedByName}`
                        : "Pending"}
                  </td>
                  <td className="px-3 py-3 text-right space-x-1.5 whitespace-nowrap">
                    {canExecute && act.status === "FAILED" && (
                      <button
                        type="button"
                        onClick={() => retryMutation.mutate(act.id)}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </button>
                    )}
                    {canExecute && act.toolName && act.status === "SUCCESSFUL" && (
                      <button
                        type="button"
                        onClick={() => verifyMutation.mutate(act.id)}
                        className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Verify
                      </button>
                    )}
                    {canManage &&
                      (act.status === "MANUAL_REVIEW" || act.status === "FAILED") && (
                        <button
                          type="button"
                          onClick={() => setManualActionId(act.id)}
                          className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 cursor-pointer"
                        >
                          <Wrench className="h-3 w-3" />
                          Manual Complete
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmDialog
        open={confirmExecuteOpen}
        title="Execute Approved Offboarding Plan"
        description={`This will invoke ${actions.length} approved remediation actions for ${wf.employee.fullName} in dependency order and independently verify each result.`}
        confirmLabel="Execute Plan"
        destructive
        loading={executeMutation.isPending}
        onConfirm={() => executeMutation.mutate()}
        onCancel={() => setConfirmExecuteOpen(false)}
      />

      {manualActionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <h3 className="text-base font-semibold text-slate-900">Record Manual Completion</h3>
            <textarea
              rows={3}
              value={manualNotes}
              onChange={(e) => setManualNotes(e.target.value)}
              placeholder="Enter verification evidence or ticket reference..."
              className="w-full rounded-lg border border-slate-200 p-3 text-xs"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setManualActionId(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={manualNotes.trim().length < 3 || manualMutation.isPending}
                onClick={() => manualMutation.mutate()}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                Save Evidence
              </button>
            </div>
          </div>
        </div>
      )}

      {reportData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Offboarding Verification Report
                </h3>
                <p className="text-[11px] font-mono text-slate-500">
                  SHA-256: {String(reportData.reportHashSha256)}
                </p>
              </div>
              <div className="flex gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={downloadJsonReport}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => setReportData(null)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
            <pre className="rounded-lg bg-slate-50 p-4 text-[11px] text-slate-800 overflow-x-auto">
              {JSON.stringify(reportData, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
