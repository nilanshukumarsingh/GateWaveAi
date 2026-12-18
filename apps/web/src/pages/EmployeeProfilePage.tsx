import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, KeyRound, Radar, UserMinus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState, PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import {
  fetchEmployeeDetail,
  fetchEmployeeFootprint,
  scanEmployeeFootprint,
} from "../services/employeeService";
import { workflowsApi } from "../services/platformService";

type TabId = "overview" | "access" | "documents" | "hardware" | "licenses" | "workflows";

export function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabId>("overview");
  const [showOffboardModal, setShowOffboardModal] = useState(false);
  const [exitDate, setExitDate] = useState(new Date().toISOString().slice(0, 10));
  const [exitReason, setExitReason] = useState("Voluntary resignation");

  const detailQuery = useQuery({
    queryKey: ["employee", id],
    queryFn: () => fetchEmployeeDetail(id!),
    enabled: Boolean(id),
  });

  const footprintQuery = useQuery({
    queryKey: ["employee", id, "footprint"],
    queryFn: () => fetchEmployeeFootprint(id!),
    enabled: Boolean(id),
  });

  const scanMutation = useMutation({
    mutationFn: () => scanEmployeeFootprint(id!),
    onSuccess: (scan) => {
      toast.success(
        `Scan complete: ${scan.discoveredExternalResources.length} external, ${scan.discrepancies.length} discrepancies`
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const offboardMutation = useMutation({
    mutationFn: () =>
      workflowsApi.initiateOffboard(id!, {
        exitDate,
        exitReason,
      }),
    onSuccess: (wf) => {
      toast.success("Offboarding workflow ready");
      void queryClient.invalidateQueries({ queryKey: ["employee", id] });
      navigate(`/offboarding?workflowId=${wf.id}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.error?.message ?? "Failed to initiate offboarding");
    },
  });

  if (detailQuery.isLoading || footprintQuery.isLoading) return <PageSkeleton />;
  if (!detailQuery.data || !footprintQuery.data) {
    return <div className="text-sm text-rose-600">Unable to load employee profile.</div>;
  }

  const emp = detailQuery.data;
  const fp = footprintQuery.data;
  const canScan =
    user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN" || user?.role === "IT_ADMIN";
  const canOffboard = user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN";

  const tabs: Array<{ id: TabId; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "access", label: `Application Access (${fp.applicationAccess.length})` },
    { id: "documents", label: "Documents" },
    { id: "hardware", label: `Hardware (${fp.hardwareAssets.length})` },
    { id: "licenses", label: `Licenses (${fp.softwareLicenses.length})` },
    { id: "workflows", label: `Workflows (${fp.workflows.length})` },
  ];

  const driveDocs = fp.applicationAccess.filter(
    (g) => g.provider === "GOOGLE_DRIVE" || g.provider === "GOOGLE_DOCS"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/employees"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold text-slate-900">{emp.fullName}</h1>
              <StatusBadge value={emp.lifecycleStatus} />
            </div>
            <p className="text-xs text-slate-500">
              {emp.employeeCode} • {emp.designation} • {emp.department.name} • {emp.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {canScan && (
            <button
              type="button"
              disabled={scanMutation.isPending}
              onClick={() => scanMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Radar className="h-3.5 w-3.5 text-indigo-600" />
              {scanMutation.isPending ? "Scanning..." : "Scan Footprint"}
            </button>
          )}
          {canOffboard && (
            <button
              type="button"
              onClick={() => setShowOffboardModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
            >
              <UserMinus className="h-3.5 w-3.5" />
              {emp.lifecycleStatus === "OFFBOARDING" ? "Open Offboarding" : "Start Offboarding"}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === t.id
                ? "border-indigo-600 text-indigo-700"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">Employee Record</h2>
            <div className="grid grid-cols-2 gap-y-2.5">
              <span className="text-slate-500">Manager</span>
              <span className="font-medium text-slate-900">{emp.manager?.fullName ?? "—"}</span>
              <span className="text-slate-500">Onboarding Buddy</span>
              <span className="font-medium text-slate-900">{emp.buddy?.fullName ?? "—"}</span>
              <span className="text-slate-500">Joining Date</span>
              <span className="font-medium text-slate-900">
                {new Date(emp.joiningDate).toLocaleDateString()}
              </span>
              <span className="text-slate-500">Exit Date</span>
              <span className="font-medium text-slate-900">
                {emp.exitDate ? new Date(emp.exitDate).toLocaleDateString() : "—"}
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-slate-900">Footprint Summary</h2>
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              {fp.dataOriginNote}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Active Grants</div>
                <div className="text-lg font-semibold text-slate-900">
                  {fp.summary.activeAccessGrants}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">High-Risk Grants</div>
                <div className="text-lg font-semibold text-rose-600">
                  {fp.summary.highRiskAccessGrants}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Assigned Hardware</div>
                <div className="text-lg font-semibold text-slate-900">
                  {fp.summary.assignedHardware}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="text-slate-500">Est. License Savings</div>
                <div className="text-lg font-semibold text-emerald-700">
                  ${(fp.summary.potentialMonthlyLicenseSavings.USD ?? 0).toFixed(2)}/mo
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === "access" && (
        fp.applicationAccess.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No application access recorded"
            description="There are no application grants in this employee’s current footprint."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Application</th>
                  <th className="px-4 py-3 font-medium">Resource</th>
                  <th className="px-4 py-3 font-medium">Permission</th>
                  <th className="px-4 py-3 font-medium">Risk</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fp.applicationAccess.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{g.applicationName}</td>
                    <td className="px-4 py-3 text-slate-700">{g.resourceName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{g.permissionLevel}</td>
                    <td className="px-4 py-3">
                      <StatusBadge value={g.riskLevel} />
                    </td>
                    <td className="px-4 py-3 text-slate-500">{g.dataSource}</td>
                    <td className="px-4 py-3">
                      <StatusBadge value={g.accessStatus} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === "documents" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Accessible Company Documents</h2>
          {driveDocs.length === 0 ? (
            <p className="text-slate-500">No Drive or Docs resources recorded.</p>
          ) : (
            driveDocs.map((d) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
              >
                <div>
                  <div className="font-medium text-slate-900">{d.resourceName}</div>
                  <div className="text-slate-500">
                    {d.applicationName} • Role: {d.permissionLevel}
                  </div>
                </div>
                <StatusBadge value={d.accessStatus} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "hardware" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Assigned Hardware</h2>
          {fp.hardwareAssets.length === 0 ? (
            <p className="text-slate-500">No hardware assets assigned.</p>
          ) : (
            fp.hardwareAssets.map((hw) => (
              <div
                key={hw.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5"
              >
                <div>
                  <div className="font-medium text-slate-900">{hw.assetName}</div>
                  <div className="text-slate-500">
                    {hw.assetTag} • {hw.assetType}
                  </div>
                </div>
                <StatusBadge value={hw.assignmentStatus} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "licenses" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Software Licenses</h2>
          {fp.softwareLicenses.length === 0 ? (
            <p className="text-slate-500">No software licenses assigned.</p>
          ) : (
            fp.softwareLicenses.map((lic) => (
              <div
                key={lic.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5"
              >
                <div>
                  <div className="font-medium text-slate-900">
                    {lic.applicationName} — {lic.subscriptionPlan}
                  </div>
                  <div className="text-slate-500">
                    {lic.currency} {lic.costPerSeat} / {lic.billingCycle}
                  </div>
                </div>
                <StatusBadge value={lic.assignmentStatus} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "workflows" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
          <h2 className="text-sm font-semibold text-slate-900">Lifecycle Workflows</h2>
          {fp.workflows.length === 0 ? (
            <p className="text-slate-500">No workflows recorded.</p>
          ) : (
            fp.workflows.map((wf) => (
              <div
                key={wf.id}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5"
              >
                <div>
                  <div className="font-medium text-slate-900">{wf.workflowType}</div>
                  <div className="text-slate-500">{wf.aiSummary}</div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge value={wf.status} />
                  {wf.workflowType === "OFFBOARDING" && (
                    <Link
                      to={`/offboarding?workflowId=${wf.id}`}
                      className="rounded-md bg-indigo-600 px-2.5 py-1 text-white hover:bg-indigo-700"
                    >
                      Open Console
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {showOffboardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Initiate Offboarding — {emp.fullName}
            </h2>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Last Working Date
              </label>
              <input
                type="date"
                value={exitDate}
                onChange={(e) => setExitDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Exit Reason</label>
              <input
                value={exitReason}
                onChange={(e) => setExitReason(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOffboardModal(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={offboardMutation.isPending}
                onClick={() => offboardMutation.mutate()}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
              >
                {offboardMutation.isPending ? "Opening..." : "Continue to Offboarding"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
