import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, Plus, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PageSkeleton } from "../components/ui/EmptyState";
import { useAuth } from "../context/AuthContext";
import { governanceApi } from "../services/platformService";

export function KnowledgeBasePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ title: "", category: "Access Governance", content: "", source: "" });

  const docsQuery = useQuery({
    queryKey: ["knowledge", search],
    queryFn: () => governanceApi.listKnowledge({ search: search || undefined }),
  });

  const createMutation = useMutation({
    mutationFn: () => governanceApi.createKnowledge(form),
    onSuccess: () => {
      toast.success("Policy document added");
      setShowAdd(false);
      setForm({ title: "", category: "Access Governance", content: "", source: "" });
      void queryClient.invalidateQueries({ queryKey: ["knowledge"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Failed"),
  });

  if (docsQuery.isLoading) return <PageSkeleton />;
  const canEdit = user?.role === "ORG_ADMIN" || user?.role === "HR_ADMIN" || user?.role === "IT_ADMIN";

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Company Knowledge Base
          </h1>
          <p className="text-xs text-slate-500">
            Indexed policies used by AI Copilot RAG and risk evaluations
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Policy
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search policies..."
          className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {(docsQuery.data ?? []).map((doc: any) => (
          <div key={doc.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-indigo-600 shrink-0" />
                <h2 className="text-sm font-semibold text-slate-900">{doc.title}</h2>
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-mono text-slate-600">
                {doc.source}
              </span>
            </div>
            <div className="text-[11px] font-medium text-indigo-600">{doc.category}</div>
            <p className="text-xs leading-relaxed text-slate-600">{doc.content}</p>
          </div>
        ))}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl space-y-3"
          >
            <h2 className="text-base font-semibold text-slate-900">Add Policy Document</h2>
            <input
              required
              placeholder="Title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
              <input
                required
                placeholder="Code (SEC-POL-007)"
                value={form.source}
                onChange={(e) => setForm({ ...form, source: e.target.value })}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs"
              />
            </div>
            <textarea
              required
              rows={4}
              placeholder="Policy content..."
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              className="w-full rounded-lg border border-slate-200 p-3 text-xs"
            />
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
                Save Document
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
