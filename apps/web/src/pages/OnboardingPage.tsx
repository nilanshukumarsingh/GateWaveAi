import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, Plus, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageSkeleton } from "../components/ui/EmptyState";
import { StatusBadge } from "../components/ui/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { fetchDepartments } from "../services/employeeService";
import { workflowsApi } from "../services/platformService";

export function OnboardingPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [showWizard, setShowWizard] = useState(false);
  const [form, setForm] = useState({
    employeeCode: "",
    fullName: "",
    email: "",
    designation: "",
    departmentId: "",
    joiningDate: new Date().toISOString().slice(0, 10),
  });

  const departmentsQuery = useQuery({
    queryKey: ["departments"],
    queryFn: fetchDepartments,
  });

  const workflowsQuery = useQuery({
    queryKey: ["workflows", "ONBOARDING"],
    queryFn: () => workflowsApi.list({ workflowType: "ONBOARDING" }),
  });

  const activeId = workflowsQuery.data?.[0]?.id ?? null;
  const detailQuery = useQuery({
    queryKey: ["workflow", activeId],
    queryFn: () => workflowsApi.get(activeId!),
    enabled: Boolean(activeId),
  });

  const onboardMutation = useMutation({
    mutationFn: () => workflowsApi.initiateOnboard(form),
    onSuccess: () => {
      toast.success("Onboarding workflow & AI recommendations created");
      setShowWizard(false);
      void queryClient.invalidateQueries({ queryKey: ["workflows"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Failed"),
  });

  const toggleTaskMutation = useMutation({
    mutationFn: ({ taskId, isCompleted }: { taskId: string; isCompleted: boolean }) =>
      workflowsApi.toggleOnboardingTask(taskId, isCompleted),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workflow", activeId] });
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onboardMutation.mutate();
  };

  if (workflowsQuery.isLoading) return <PageSkeleton />;

  const wf = detailQuery.data;
  const tasks = (wf?.onboardingTasks ?? []) as Array<any>;
  const completedTasks = tasks.filter((t) => t.isCompleted).length;
  const readiness = tasks.length > 0 ? Math.round((completedTasks / tasks.length) * 100) : 0;
  const aiRec = wf?.aiAnalysis as any;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            AI-Assisted Onboarding & Launchpad
          </h1>
          <p className="text-xs text-slate-500">
            Least-privilege access bundle recommendations, hardware readiness, and Day 1–90 milestones
          </p>
        </div>

        {(user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN") && (
          <button
            type="button"
            onClick={() => setShowWizard(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            New Onboarding
          </button>
        )}
      </div>

      {!wf ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          <UserPlus className="h-8 w-8 mx-auto text-slate-400 mb-2" />
          No onboarding workflows yet. Click &ldquo;New Onboarding&rdquo; to generate an AI-recommended
          access bundle and Day 1–90 launchpad.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">{wf.employee.fullName}</h2>
                <p className="text-xs text-slate-500">
                  {wf.employee.designation} • {wf.employee.department.name}
                </p>
              </div>
              <StatusBadge value={wf.status} />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-500">Day 1 Readiness</span>
                <span className="font-semibold text-indigo-700">{readiness}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-indigo-600" style={{ width: `${readiness}%` }} />
              </div>
            </div>

            {aiRec?.applications && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">Recommended Applications</span>
                  {aiRec.source && <StatusBadge value={aiRec.source} />}
                </div>
                {aiRec.applications.map((app: any, idx: number) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="font-medium text-slate-900">
                      {app.applicationName} ({app.permissionLevel})
                    </div>
                    <div className="text-slate-500">{app.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Onboarding Checklist ({completedTasks}/{tasks.length} completed)
            </h2>
            <div className="space-y-2">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() =>
                    toggleTaskMutation.mutate({
                      taskId: task.id,
                      isCompleted: !task.isCompleted,
                    })
                  }
                  className="w-full flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-left text-xs hover:border-indigo-200 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    {task.isCompleted ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <span className={task.isCompleted ? "line-through text-slate-400" : "text-slate-800"}>
                      {task.title}
                    </span>
                  </div>
                  <StatusBadge value={task.milestone} />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {showWizard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-4"
          >
            <h2 className="text-base font-semibold text-slate-900">Start AI-Assisted Onboarding</h2>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Code (ACM-1100)"
                value={form.employeeCode}
                onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
              <input
                type="date"
                required
                value={form.joiningDate}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
            <input
              required
              placeholder="Full Name"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <input
              type="email"
              required
              placeholder="Work Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Designation"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
              <select
                required
                value={form.departmentId}
                onChange={(e) => setForm({ ...form, departmentId: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              >
                <option value="">Department...</option>
                {departmentsQuery.data?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowWizard(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={onboardMutation.isPending}
                className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white cursor-pointer"
              >
                {onboardMutation.isPending ? "Creating..." : "Generate Bundle & Start"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
