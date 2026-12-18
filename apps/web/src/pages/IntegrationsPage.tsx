import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bot, Cable, Plus, RefreshCw, Trash2, Wrench } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { IntegrationDto } from "@gateweave/shared";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { fetchEmployees } from "../services/employeeService";
import {
  disconnectIntegration,
  fetchIntegrations,
  fetchMcpTools,
  getGoogleConnectUrl,
  testIntegration,
  updateIntegrationMode,
} from "../services/integrationService";
import { governanceApi } from "../services/platformService";

const FUTURE_COUNTDOWN_OFFSETS: Record<string, { days: number; secondsOffset: number }> = {
  GOOGLE_WORKSPACE: { days: 14, secondsOffset: 41239 },
  SLACK: { days: 128, secondsOffset: 19405 },
  JIRA: { days: 291, secondsOffset: 72814 },
};

export function IntegrationsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const [liveModeTarget, setLiveModeTarget] = useState<IntegrationDto | null>(null);

  useEffect(() => {
    if (searchParams.get("google") === "connected") {
      toast.success("Google Drive & Docs connected via OAuth");
      searchParams.delete("google");
      setSearchParams(searchParams, { replace: true });
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    }
  }, [searchParams, setSearchParams, queryClient]);
  const [mappingForm, setMappingForm] = useState({
    employeeId: "",
    provider: "GITHUB",
    externalAccountId: "",
    externalResourceId: "",
    resourceLabel: "",
  });

  const integrationsQuery = useQuery({
    queryKey: ["integrations", user?.organizationId],
    queryFn: fetchIntegrations,
  });

  const aiStatusQuery = useQuery({
    queryKey: ["org", "ai-status"],
    queryFn: governanceApi.getAiStatus,
  });

  const toolsQuery = useQuery({
    queryKey: ["mcp", "tools"],
    queryFn: fetchMcpTools,
  });

  const mappingsQuery = useQuery({
    queryKey: ["mappings", user?.organizationId],
    queryFn: governanceApi.listMappings,
  });

  const employeesQuery = useQuery({
    queryKey: ["employees", "all-for-mapping"],
    queryFn: () => fetchEmployees({ limit: 50 }),
  });

  const testMutation = useMutation({
    mutationFn: testIntegration,
    onSuccess: (updated) => {
      toast.success(`${updated.displayName}: ${updated.connectionStatus}`);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const modeMutation = useMutation({
    mutationFn: ({ id, mode }: { id: string; mode: "LIVE" | "SANDBOX" }) =>
      updateIntegrationMode(id, mode),
    onSuccess: (updated) => {
      toast.success(`${updated.provider} switched to ${updated.executionMode} mode`);
      setLiveModeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const googleConnectMutation = useMutation({
    mutationFn: getGoogleConnectUrl,
    onSuccess: (authUrl) => {
      window.location.href = authUrl;
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.error?.message ?? "Google OAuth is not configured"),
  });

  const disconnectMutation = useMutation({
    mutationFn: disconnectIntegration,
    onSuccess: (updated) => {
      toast.success(`${updated.provider} disconnected`);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const saveMappingMutation = useMutation({
    mutationFn: () => governanceApi.saveMapping(mappingForm),
    onSuccess: () => {
      toast.success("External account mapping saved");
      setMappingForm({
        employeeId: "",
        provider: "GITHUB",
        externalAccountId: "",
        externalResourceId: "",
        resourceLabel: "",
      });
      void queryClient.invalidateQueries({ queryKey: ["mappings"] });
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.error?.message ?? "Failed to save mapping"),
  });

  const deleteMappingMutation = useMutation({
    mutationFn: governanceApi.deleteMapping,
    onSuccess: () => {
      toast.success("Mapping removed");
      void queryClient.invalidateQueries({ queryKey: ["mappings"] });
    },
  });

  const handleSaveMapping = (e: FormEvent) => {
    e.preventDefault();
    saveMappingMutation.mutate();
  };

  const canManageMode = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Integrations & MCP Hub
          </h1>
          <p className="text-xs text-slate-500">
            Manage live free-tier providers, sandbox adapters, MCP tools, and employee identity mappings
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
          <Bot className="h-4 w-4 text-indigo-600" />
          <span className="font-medium text-slate-700">Gemini API key:</span>
          <StatusBadge
            value={aiStatusQuery.data?.configured ? "CONFIGURED" : "NOT CONFIGURED"}
          />
        </div>
      </div>

      {/* Provider Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {integrationsQuery.data?.map((integration) => {
          const isFutureEnterprise =
            integration.provider === "GOOGLE_WORKSPACE" ||
            integration.provider === "SLACK" ||
            integration.provider === "JIRA";

          return (
            <div
              key={integration.id}
              className="relative overflow-hidden rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className={isFutureEnterprise ? "blur-[1.5px] opacity-60 pointer-events-none select-none space-y-3" : "space-y-3"}>
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cable className="h-4 w-4 text-indigo-600 shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {integration.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500">{integration.provider}</div>
                </div>
              </div>
              <StatusBadge value={integration.executionMode} />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">API connection</span>
              <StatusBadge value={integration.connectionStatus} />
            </div>

            {integration.provider === "GITHUB" && (
              <p className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] leading-relaxed text-amber-900">
                {integration.executionMode === "SANDBOX"
                  ? integration.connectionStatus === "CONNECTED"
                    ? "GitHub is reachable. Workflow changes are simulated and will not modify GitHub."
                    : "Workflow changes are simulated and will not modify GitHub."
                  : "Live mode: approved workflow actions can change your GitHub organization."}
              </p>
            )}

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">MCP Tools</span>
              <span className="font-medium text-slate-800">
                {integration.supportedCapabilities.length}
              </span>
            </div>

            {integration.lastError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700">
                {integration.lastError}
              </div>
            )}

            {(integration.provider === "GOOGLE_DRIVE" || integration.provider === "GOOGLE_DOCS") &&
              integration.connectionStatus !== "CONNECTED" && (
                <button
                  type="button"
                  disabled={googleConnectMutation.isPending}
                  onClick={() => googleConnectMutation.mutate()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Connect Google OAuth
                </button>
              )}

            <div className="flex gap-2">
              <button
                type="button"
                disabled={testMutation.isPending}
                onClick={() => testMutation.mutate(integration.id)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${testMutation.isPending ? "animate-spin" : ""}`}
                />
                Test Connection
              </button>

              {canManageMode && (integration.provider === "GITHUB" ||
                integration.provider === "GOOGLE_DRIVE" ||
                integration.provider === "GOOGLE_DOCS" ||
                integration.provider === "DISCORD") && (
                <button
                  type="button"
                  disabled={modeMutation.isPending ||
                    (integration.executionMode === "SANDBOX" &&
                      integration.connectionStatus !== "CONNECTED")}
                  onClick={() => integration.executionMode === "SANDBOX"
                    ? setLiveModeTarget(integration)
                    : modeMutation.mutate({ id: integration.id, mode: "SANDBOX" })}
                  title={
                    integration.executionMode === "SANDBOX" &&
                    integration.connectionStatus !== "CONNECTED"
                      ? "Test & connect provider before switching to LIVE"
                      : undefined
                  }
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-40 ${
                    integration.executionMode === "SANDBOX"
                      ? "bg-indigo-600 text-white hover:bg-indigo-700"
                      : "border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                  }`}
                >
                  {integration.executionMode === "SANDBOX" ? "Enable Live" : "Use Sandbox"}
                </button>
              )}
            </div>

            {integration.connectionStatus === "CONNECTED" && (
              <button
                type="button"
                disabled={disconnectMutation.isPending}
                onClick={() => disconnectMutation.mutate(integration.id)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                Disconnect
              </button>
            )}
              </div>

              {isFutureEnterprise && (() => {
                const cfg = FUTURE_COUNTDOWN_OFFSETS[integration.provider] ?? {
                  days: 42,
                  secondsOffset: 10000,
                };
                const totalSecInDay = 86400;
                const remainingDaySecs =
                  ((cfg.secondsOffset - tick) % totalSecInDay + totalSecInDay) % totalSecInDay;
                const extraDaysLost = Math.floor(Math.max(0, tick - cfg.secondsOffset) / totalSecInDay);
                const daysLeft = Math.max(0, cfg.days - extraDaysLost);

                return (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/45 backdrop-blur-[2px] p-4 text-center">
                    <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-[11px] font-semibold text-indigo-700 shadow-xs">
                      Coming in 346y {daysLeft}d {remainingDaySecs.toLocaleString()}s
                    </span>
                    <p className="mt-2 text-[11px] font-medium text-slate-700">
                      {integration.displayName.replace(" (Sandbox)", "")}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500 max-w-[190px]">
                      Live enterprise API planned for future; running in stateful Sandbox mode.
                    </p>
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>

      {/* External Account Mappings */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">External Account Mappings</h2>
          <p className="text-xs text-slate-500">
            Explicitly map fictional employees to authorized test GitHub usernames, Google Drive
            file IDs, or Discord user IDs before live execution.
          </p>
        </div>

        <form onSubmit={handleSaveMapping} className="grid gap-2.5 sm:grid-cols-6">
          <select
            required
            value={mappingForm.employeeId}
            onChange={(e) => setMappingForm({ ...mappingForm, employeeId: e.target.value })}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          >
            <option value="">Employee...</option>
            {employeesQuery.data?.employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.fullName}
              </option>
            ))}
          </select>

          <select
            value={mappingForm.provider}
            onChange={(e) => setMappingForm({ ...mappingForm, provider: e.target.value })}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          >
            <option value="GITHUB">GITHUB</option>
            <option value="GOOGLE_DRIVE">GOOGLE_DRIVE</option>
            <option value="GOOGLE_DOCS">GOOGLE_DOCS</option>
            <option value="DISCORD">DISCORD</option>
          </select>

          <input
            required
            placeholder="External Account ID / Username"
            value={mappingForm.externalAccountId}
            onChange={(e) =>
              setMappingForm({ ...mappingForm, externalAccountId: e.target.value })
            }
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          />

          <input
            placeholder="Resource ID (owner/repo or fileId)"
            value={mappingForm.externalResourceId}
            onChange={(e) =>
              setMappingForm({ ...mappingForm, externalResourceId: e.target.value })
            }
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          />

          <input
            placeholder="Label (optional)"
            value={mappingForm.resourceLabel}
            onChange={(e) => setMappingForm({ ...mappingForm, resourceLabel: e.target.value })}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          />

          <button
            type="submit"
            disabled={saveMappingMutation.isPending}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Mapping
          </button>
        </form>

        {(mappingsQuery.data ?? []).length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Employee</th>
                  <th className="py-2 pr-3 font-medium">Provider</th>
                  <th className="py-2 pr-3 font-medium">Account ID</th>
                  <th className="py-2 pr-3 font-medium">Resource ID</th>
                  <th className="py-2 text-right font-medium">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mappingsQuery.data.map((m: any) => (
                  <tr key={m.id}>
                    <td className="py-2 pr-3 font-medium text-slate-900">{m.employee.fullName}</td>
                    <td className="py-2 pr-3">{m.provider}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{m.externalAccountId}</td>
                    <td className="py-2 pr-3 font-mono text-slate-500">
                      {m.externalResourceId ?? "—"}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => deleteMappingMutation.mutate(m.id)}
                        className="text-rose-600 hover:text-rose-800 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(liveModeTarget)}
        title={`Enable live actions for ${liveModeTarget?.displayName ?? "this integration"}?`}
        description={`Approved lifecycle workflows can make real changes in ${liveModeTarget?.provider ?? "the connected provider"}. Existing approval requirements remain in place. You can return to sandbox mode at any time.`}
        confirmLabel="Enable Live"
        destructive
        loading={modeMutation.isPending}
        onCancel={() => setLiveModeTarget(null)}
        onConfirm={() => {
          if (liveModeTarget) {
            modeMutation.mutate({ id: liveModeTarget.id, mode: "LIVE" });
          }
        }}
      />

      {/* Read-Only MCP Tool Inspector */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Wrench className="h-4 w-4 text-indigo-600" />
          MCP Tool Inspector ({toolsQuery.data?.length ?? 0} tools discovered via stdio)
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">Tool</th>
                <th className="px-3 py-2 font-medium">Provider</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Approval</th>
                <th className="px-3 py-2 font-medium">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {toolsQuery.data?.map((tool) => (
                <tr key={tool.name}>
                  <td className="px-3 py-2 font-mono text-indigo-700">{tool.name}</td>
                  <td className="px-3 py-2 text-slate-700">{tool.provider}</td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      value={tool.classification === "WRITE" ? "HIGH" : "LOW"}
                    />
                  </td>
                  <td className="px-3 py-2 text-slate-600">
                    {tool.requiresApproval ? "Required" : "Auto (READ)"}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{tool.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
