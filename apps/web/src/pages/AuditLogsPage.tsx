import { useQuery } from "@tanstack/react-query";
import { Download, FileText } from "lucide-react";
import { useState } from "react";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { governanceApi } from "../services/platformService";

export function AuditLogsPage() {
  const [action, setAction] = useState("");
  const [executionMode, setExecutionMode] = useState("");

  const logsQuery = useQuery({
    queryKey: ["audit-logs", { action, executionMode }],
    queryFn: () =>
      governanceApi.listAuditLogs({
        action: action || undefined,
        executionMode: executionMode || undefined,
      }),
  });

  if (logsQuery.isLoading) return <PageSkeleton />;

  const apiBase = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Audit & Compliance Logs
          </h1>
          <p className="text-xs text-slate-500">
            Append-only operational ledger with automatic credential redaction
          </p>
        </div>

        <a
          href={`${apiBase}/audit-logs/export`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </a>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
        <input
          type="text"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          placeholder="Filter by action (e.g. EMPLOYEE_CREATED, MCP_ACTION)..."
          className="flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
        />
        <select
          value={executionMode}
          onChange={(e) => setExecutionMode(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs"
        >
          <option value="">All Modes</option>
          <option value="LIVE">LIVE</option>
          <option value="SANDBOX">SANDBOX</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Timestamp</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Entity</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Mode</th>
                <th className="px-4 py-3 font-medium">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(logsQuery.data ?? []).map((log: any) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    <span className="inline-flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-slate-400" />
                      {log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {log.entityType} ({log.entityId.slice(0, 8)}...)
                  </td>
                  <td className="px-4 py-3 font-mono text-slate-500">
                    {log.actorId ? log.actorId.slice(0, 8) : log.actorType}
                  </td>
                  <td className="px-4 py-3">
                    {log.executionMode ? <StatusBadge value={log.executionMode} /> : "—"}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 max-w-xs truncate">
                    {log.metadata ? JSON.stringify(log.metadata) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
