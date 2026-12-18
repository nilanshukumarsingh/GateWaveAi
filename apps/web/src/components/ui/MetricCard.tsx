import type { LucideIcon } from "lucide-react";
import { cn } from "../../lib/utils";

interface MetricCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "indigo" | "amber" | "rose" | "emerald";
}

const TONE_MAP = {
  default: "text-slate-600 bg-slate-100",
  indigo: "text-indigo-600 bg-indigo-50",
  amber: "text-amber-600 bg-amber-50",
  rose: "text-rose-600 bg-rose-50",
  emerald: "text-emerald-600 bg-emerald-50",
};

const ACCENT_MAP = {
  default: "border-t-slate-300",
  indigo: "border-t-indigo-500",
  amber: "border-t-amber-500",
  rose: "border-t-rose-500",
  emerald: "border-t-emerald-500",
};

export function MetricCard({ label, value, hint, icon: Icon, tone = "default" }: MetricCardProps) {
  return (
    <div className={cn("rounded-xl border border-t-2 border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-slate-300/90 hover:shadow-sm sm:p-5", ACCENT_MAP[tone])}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {Icon && (
          <span className={cn("flex h-7 w-7 items-center justify-center rounded-lg", TONE_MAP[tone])}>
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>
      <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-950 tabular-nums sm:text-3xl">
        {value}
      </div>
      {hint && <p className="mt-1 text-[11px] text-slate-500">{hint}</p>}
    </div>
  );
}
