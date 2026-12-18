import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, HardDrive, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { governanceApi } from "../services/platformService";

export function HardwarePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ assetTag: "", name: "", assetType: "LAPTOP", serialNumber: "" });

  const assetsQuery = useQuery({
    queryKey: ["hardware", user?.id],
    queryFn: governanceApi.listHardware,
  });

  const createMutation = useMutation({
    mutationFn: () => governanceApi.createHardware(form),
    onSuccess: () => {
      toast.success("Hardware asset created");
      setShowAdd(false);
      setForm({ assetTag: "", name: "", assetType: "LAPTOP", serialNumber: "" });
      void queryClient.invalidateQueries({ queryKey: ["hardware"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Failed"),
  });

  const returnMutation = useMutation({
    mutationFn: governanceApi.confirmHardwareReturn,
    onSuccess: () => {
      toast.success("Physical hardware return confirmed");
      void queryClient.invalidateQueries({ queryKey: ["hardware"] });
    },
  });

  if (assetsQuery.isLoading) return <PageSkeleton />;
  const isItAdmin = user?.role === "ORG_ADMIN" || user?.role === "IT_ADMIN";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Hardware Assets</h1>
          <p className="text-xs text-slate-500">
            Track physical devices and human-confirmed returns (separate from software access revocation)
          </p>
        </div>

        {isItAdmin && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Hardware
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Tag</th>
              <th className="px-4 py-3 font-medium">Asset</th>
              <th className="px-4 py-3 font-medium">Assigned To</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(assetsQuery.data ?? []).map((hw: any) => (
              <tr key={hw.id}>
                <td className="px-4 py-3 font-mono text-slate-600">{hw.assetTag}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <HardDrive className="h-3.5 w-3.5 text-slate-400" />
                    {hw.name}
                  </div>
                  <div className="text-slate-500">
                    {hw.assetType} • SN: {hw.serialNumber ?? "—"}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {hw.assignedEmployee ? (
                    <span>
                      {hw.assignedEmployee.fullName} ({hw.assignedEmployee.lifecycleStatus})
                    </span>
                  ) : (
                    "Unassigned"
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge value={hw.status} />
                </td>
                <td className="px-4 py-3 text-right">
                  {isItAdmin &&
                    (hw.status === "ASSIGNED" || hw.status === "RETURN_PENDING") && (
                      <button
                        type="button"
                        onClick={() => returnMutation.mutate(hw.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Confirm Return
                      </button>
                    )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">Add Hardware Asset</h2>
            <input
              required
              placeholder="Asset Tag (ACM-HW-0099)"
              value={form.assetTag}
              onChange={(e) => setForm({ ...form, assetTag: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <input
              required
              placeholder='Asset Name (e.g. MacBook Pro 14" M3)'
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <select
              value={form.assetType}
              onChange={(e) => setForm({ ...form, assetType: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            >
              <option value="LAPTOP">LAPTOP</option>
              <option value="MONITOR">MONITOR</option>
              <option value="ACCESS_CARD">ACCESS_CARD</option>
              <option value="SECURITY_KEY">SECURITY_KEY</option>
              <option value="MOBILE_DEVICE">MOBILE_DEVICE</option>
              <option value="OTHER">OTHER</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                Save Asset
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
