import { cn } from "../../lib/utils";

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  CONNECTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  VERIFIED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RETURNED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PROVISIONED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  LIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  LOW: "bg-slate-100 text-slate-700 border-slate-200",

  ONBOARDING: "bg-blue-50 text-blue-700 border-blue-200",
  PRE_BOARDING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  EXECUTING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  SCANNING: "bg-indigo-50 text-indigo-700 border-indigo-200",
  ASSIGNED: "bg-blue-50 text-blue-700 border-blue-200",
  SUCCESSFUL: "bg-blue-50 text-blue-700 border-blue-200",
  AVAILABLE: "bg-slate-100 text-slate-700 border-slate-200",

  OFFBOARDING: "bg-amber-50 text-amber-800 border-amber-200",
  AWAITING_APPROVAL: "bg-amber-50 text-amber-800 border-amber-200",
  PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  RETURN_PENDING: "bg-amber-50 text-amber-800 border-amber-200",
  MANUAL_REVIEW: "bg-amber-50 text-amber-800 border-amber-200",
  SANDBOX: "bg-amber-50 text-amber-800 border-amber-200",
  SANDBOX_ONLY: "bg-amber-50 text-amber-800 border-amber-200",
  MEDIUM: "bg-amber-50 text-amber-800 border-amber-200",
  DRAFT: "bg-slate-100 text-slate-700 border-slate-200",
  NOT_CONFIGURED: "bg-slate-100 text-slate-600 border-slate-200",

  FAILED: "bg-rose-50 text-rose-700 border-rose-200",
  REJECTED: "bg-rose-50 text-rose-700 border-rose-200",
  BLOCKED: "bg-rose-50 text-rose-700 border-rose-200",
  ERROR: "bg-rose-50 text-rose-700 border-rose-200",
  HIGH: "bg-orange-50 text-orange-700 border-orange-200",
  CRITICAL: "bg-rose-50 text-rose-700 border-rose-200",
  EXPIRED: "bg-rose-50 text-rose-700 border-rose-200",
  OFFBOARDED: "bg-slate-100 text-slate-600 border-slate-200",
};

export function StatusBadge({ value, className }: { value: string; className?: string }) {
  const style = STATUS_STYLES[value] ?? "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        style,
        className
      )}
    >
      {value.replace(/_/g, " ")}
    </span>
  );
}
