import { useQuery } from "@tanstack/react-query";
import { Activity, Database, RefreshCw, Server, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { fetchHealthStatus } from "../services/healthService";

export function HomePage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["health"],
    queryFn: fetchHealthStatus,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const handleRefresh = async () => {
    const result = await refetch();
    if (result.isError) {
      toast.error("Backend health check failed");
    } else if (result.data?.database === "connected") {
      toast.success("Backend and database are connected");
    } else {
      toast.warning(`Backend is up; database is ${result.data?.database ?? "unavailable"}`);
    }
  };

  const backendUp = !isLoading && !isError && data?.backend === "up";
  const dbStatus = isError ? "unreachable" : (data?.database ?? "checking");

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/70 p-8 shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-white">GateWeave AI</h1>
              <p className="text-xs uppercase tracking-wider text-indigo-400 font-medium">
                Phase 1 — Foundation
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            disabled={isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh Status
          </button>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-slate-300">
          Enterprise employee lifecycle, access governance, and HR-to-IT orchestration platform.
          Connects employee onboarding, role changes, and verified offboarding with human-in-the-loop
          approvals and MCP tool execution.
        </p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-slate-300">
                <Server className="h-4 w-4 text-slate-400" />
                Backend API
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isLoading
                    ? "bg-slate-800 text-slate-300"
                    : backendUp
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                }`}
              >
                <Activity className="h-3 w-3" />
                {isLoading ? "Checking..." : backendUp ? "Connected" : "Unreachable"}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {data ? `Service: ${data.service} • Uptime: ${data.uptimeSeconds}s` : "Target: /api/v1/health"}
            </p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-medium text-slate-300">
                <Database className="h-4 w-4 text-slate-400" />
                PostgreSQL
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isLoading
                    ? "bg-slate-800 text-slate-300"
                    : dbStatus === "connected"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : dbStatus === "not_configured"
                        ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        : "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                }`}
              >
                {isLoading ? "Checking..." : dbStatus}
              </span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {dbStatus === "not_configured"
                ? "Set DATABASE_URL in apps/api/.env to connect."
                : data
                  ? `Checked at ${new Date(data.timestamp).toLocaleTimeString()}`
                  : isError
                    ? (error instanceof Error ? error.message : "Backend unreachable")
                    : "Waiting for health check..."}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
