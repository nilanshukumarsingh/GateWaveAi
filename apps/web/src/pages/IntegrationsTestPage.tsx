import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Cable, CheckCircle2, RefreshCw, ShieldAlert, Wrench } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";
import { fetchIntegrations, fetchMcpTools, testIntegration } from "../services/integrationService";

export function IntegrationsTestPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const integrationsQuery = useQuery({
    queryKey: ["integrations", user?.organizationId],
    queryFn: fetchIntegrations,
  });

  const toolsQuery = useQuery({
    queryKey: ["mcp", "tools"],
    queryFn: fetchMcpTools,
  });

  const testMutation = useMutation({
    mutationFn: testIntegration,
    onSuccess: (updated) => {
      toast.success(`${updated.displayName}: ${updated.connectionStatus}`);
      void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : "Test connection failed");
    },
  });

  const canTest = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <Cable className="h-6 w-6 text-indigo-400" />
            <div>
              <h1 className="text-lg font-semibold text-white">
                Integrations & MCP Tool Inspector (Phase 3)
              </h1>
              <p className="text-xs text-slate-400">
                Live & Sandbox provider connectivity • Read-only MCP tool discovery
              </p>
            </div>
          </div>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Directory
          </Link>
        </header>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Configured Providers</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {integrationsQuery.data?.map((integration) => (
              <div
                key={integration.id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-white">{integration.displayName}</div>
                    <div className="text-xs text-slate-400">{integration.provider}</div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      integration.executionMode === "LIVE"
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                        : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                    }`}
                  >
                    {integration.executionMode}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Status</span>
                  <span className="font-medium text-slate-200">{integration.connectionStatus}</span>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Tools</span>
                  <span className="text-slate-300">{integration.supportedCapabilities.length}</span>
                </div>

                <div className="text-[11px] text-slate-500">
                  Last checked:{" "}
                  {integration.lastSyncedAt
                    ? new Date(integration.lastSyncedAt).toLocaleString()
                    : "Never"}
                </div>

                {integration.lastError && (
                  <div className="rounded-md bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-300">
                    {integration.lastError}
                  </div>
                )}

                {canTest && (
                  <button
                    type="button"
                    disabled={testMutation.isPending}
                    onClick={() => testMutation.mutate(integration.id)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${testMutation.isPending ? "animate-spin" : ""}`}
                    />
                    Test Connection
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Wrench className="h-4 w-4 text-indigo-400" />
              Read-Only MCP Tool Inspector ({toolsQuery.data?.length ?? 0} discovered via stdio)
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Tool Name</th>
                  <th className="py-2 pr-3">Provider</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Approval</th>
                  <th className="py-2">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {toolsQuery.data?.map((tool) => (
                  <tr key={tool.name}>
                    <td className="py-2.5 pr-3 font-mono text-indigo-300">{tool.name}</td>
                    <td className="py-2.5 pr-3 text-slate-300">{tool.provider}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          tool.classification === "WRITE"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-emerald-500/15 text-emerald-300"
                        }`}
                      >
                        {tool.classification}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      {tool.requiresApproval ? (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <ShieldAlert className="h-3 w-3" />
                          Required
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-slate-400">
                          <CheckCircle2 className="h-3 w-3" />
                          Read-only
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-slate-400">{tool.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
