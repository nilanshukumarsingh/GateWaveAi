import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CreditCard, Recycle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { PageSkeleton } from "../components/ui/EmptyState";
import { MetricCard } from "../components/ui/MetricCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { governanceApi } from "../services/platformService";

export function SubscriptionsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const subsQuery = useQuery({
    queryKey: ["subscriptions", user?.organizationId],
    queryFn: governanceApi.listSubscriptions,
  });

  const reclaimMutation = useMutation({
    mutationFn: governanceApi.reclaimLicense,
    onSuccess: () => {
      toast.success("Internal seat reclaimed (vendor billing unchanged)");
      void queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Reclaim failed"),
  });

  if (subsQuery.isLoading) return <PageSkeleton />;

  const subs = (subsQuery.data?.subscriptions ?? []) as Array<any>;
  const analytics = subsQuery.data?.analytics;
  const monthlyUsd = analytics?.monthlySpendByCurrency?.USD ?? 0;
  const reclaimableUsd = analytics?.reclaimableSpendByCurrency?.USD ?? 0;
  const canReclaim = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          SaaS Subscriptions & License Optimization
        </h1>
        <p className="text-xs text-slate-500">
          {analytics?.disclaimer}
        </p>
      </div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Monthly SaaS Spend (USD)"
          value={`$${monthlyUsd.toFixed(2)}`}
          hint={`Annualized: $${(monthlyUsd * 12).toFixed(2)}`}
          icon={CreditCard}
          tone="indigo"
        />
        <MetricCard
          label="Seat Utilization"
          value={`${analytics?.assignedSeats ?? 0} / ${analytics?.totalSeats ?? 0}`}
          hint={`${analytics?.availableSeats ?? 0} available seats`}
          icon={Sparkles}
        />
        <MetricCard
          label="Est. Reclaimable / mo"
          value={`$${reclaimableUsd.toFixed(2)}`}
          hint="Seats assigned to departing staff"
          icon={Recycle}
          tone="emerald"
        />
        <MetricCard
          label="Active Plans"
          value={subs.length}
          hint="Tracked organization plans"
          icon={CreditCard}
        />
      </section>

      <div className="space-y-4">
        {subs.map((sub) => {
          const pct = sub.totalSeats > 0 ? Math.round((sub.assignedSeats / sub.totalSeats) * 100) : 0;
          return (
            <div key={sub.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {sub.application.name} — {sub.planName}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {sub.currency} {sub.costPerSeat} / seat ({sub.billingCycle}) • Renewal:{" "}
                    {new Date(sub.renewalDate).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div className="font-medium text-slate-900">
                    {sub.assignedSeats} / {sub.totalSeats} seats ({pct}%)
                  </div>
                  {sub.reclaimableCount > 0 && (
                    <div className="text-amber-700 font-medium">
                      {sub.reclaimableCount} reclaimable seat(s)
                    </div>
                  )}
                </div>
              </div>

              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-indigo-600" style={{ width: `${pct}%` }} />
              </div>

              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                {sub.assignments.map((a: any) => {
                  const isDeparting =
                    a.employee.lifecycleStatus === "OFFBOARDING" ||
                    a.employee.lifecycleStatus === "OFFBOARDED";
                  return (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                    >
                      <div>
                        <div className="font-medium text-slate-900">{a.employee.fullName}</div>
                        <div className="text-[11px] text-slate-500">{a.employee.lifecycleStatus}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge value={a.status} />
                        {canReclaim && a.status === "ACTIVE" && isDeparting && (
                          <button
                            type="button"
                            onClick={() => reclaimMutation.mutate(a.id)}
                            className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 cursor-pointer"
                          >
                            Reclaim
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
