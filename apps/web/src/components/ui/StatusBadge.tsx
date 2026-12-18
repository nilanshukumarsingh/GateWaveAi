import { cn } from "../../lib/utils";

const STATUS_STYLES: Record<string, { badge: string; dot: string }> = {
  ACTIVE: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  CONNECTED: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  VERIFIED: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  APPROVED: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  COMPLETED: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  RETURNED: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  PROVISIONED: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  LIVE: { badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80", dot: "bg-emerald-500" },
  GEMINI: { badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80", dot: "bg-indigo-500" },
  LOW: { badge: "bg-slate-100 text-slate-700 border-slate-200/80", dot: "bg-slate-400" },

  ONBOARDING: { badge: "bg-blue-50 text-blue-700 border-blue-200/80", dot: "bg-blue-500" },
  PRE_BOARDING: { badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80", dot: "bg-indigo-500" },
  EXECUTING: { badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80", dot: "bg-indigo-500 animate-pulse" },
  SCANNING: { badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80", dot: "bg-indigo-500 animate-pulse" },
  ASSIGNED: { badge: "bg-blue-50 text-blue-700 border-blue-200/80", dot: "bg-blue-500" },
  SUCCESSFUL: { badge: "bg-blue-50 text-blue-700 border-blue-200/80", dot: "bg-blue-500" },
  AVAILABLE: { badge: "bg-slate-100 text-slate-700 border-slate-200/80", dot: "bg-slate-400" },

  OFFBOARDING: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  AWAITING_APPROVAL: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  PENDING: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  RETURN_PENDING: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  MANUAL_REVIEW: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  SANDBOX: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  SANDBOX_ONLY: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  DETERMINISTIC_DEMO: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  MEDIUM: { badge: "bg-amber-50 text-amber-800 border-amber-200/80", dot: "bg-amber-500" },
  DRAFT: { badge: "bg-slate-100 text-slate-700 border-slate-200/80", dot: "bg-slate-400" },
  NOT_CONFIGURED: { badge: "bg-slate-100 text-slate-600 border-slate-200/80", dot: "bg-slate-400" },

  FAILED: { badge: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
  REJECTED: { badge: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
  BLOCKED: { badge: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
  ERROR: { badge: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
  HIGH: { badge: "bg-orange-50 text-orange-700 border-orange-200/80", dot: "bg-orange-500" },
  CRITICAL: { badge: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
  EXPIRED: { badge: "bg-rose-50 text-rose-700 border-rose-200/80", dot: "bg-rose-500" },
  OFFBOARDED: { badge: "bg-slate-100 text-slate-600 border-slate-200/80", dot: "bg-slate-400" },
};

export function StatusBadge({ value, className }: { value: string; className?: string }) {
  const entry = STATUS_STYLES[value] ?? {
    badge: "bg-slate-100 text-slate-700 border-slate-200/80",
    dot: "bg-slate-400",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        entry.badge,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", entry.dot)} />
      {value.replace(/_/g, " ")}
    </span>
  );
}
