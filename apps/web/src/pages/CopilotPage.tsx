import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { StatusBadge } from "../components/ui/StatusBadge";
import { governanceApi } from "../services/platformService";

const EXAMPLE_PROMPTS = [
  "Explain Rahul Mehta's offboarding plan",
  "What is our temporary access policy?",
  "Which software licenses can potentially be reclaimed?",
  "How can I request GitHub access?",
];

export function CopilotPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [lastMeta, setLastMeta] = useState<{ source?: string; limitations?: string | null } | null>(null);

  const historyQuery = useQuery({
    queryKey: ["copilot", "history"],
    queryFn: governanceApi.copilotHistory,
  });

  const chatMutation = useMutation({
    mutationFn: (message: string) => governanceApi.copilotChat(message),
    onSuccess: (data) => {
      setLastMeta({
        source: data.response?.source,
        limitations: data.response?.limitations,
      });
      setInput("");
      void queryClient.invalidateQueries({ queryKey: ["copilot", "history"] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error?.message ?? "Copilot failed"),
  });

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    chatMutation.mutate(input.trim());
  };

  const messages = (historyQuery.data ?? []) as Array<any>;

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            GateWeave AI Copilot
          </h1>
          <p className="text-xs text-slate-500">
            Policy-grounded assistant with authorized database context (never executes changes without approval)
          </p>
        </div>
        {lastMeta?.source && <StatusBadge value={lastMeta.source} />}
      </div>

      <div className="flex flex-wrap gap-2">
        {EXAMPLE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => chatMutation.mutate(prompt)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 hover:border-indigo-300 hover:text-indigo-700 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="h-[min(36vh,380px)] min-h-[180px] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-2 text-center text-xs text-slate-500">
            <img
              src="/gateweave-icon.png"
              alt="GateWeave AI Bot"
              className="h-12 w-12 mx-auto rounded-xl border border-slate-200 object-cover mb-3"
            />
            Ask a question about company policies, offboarding plans, hardware, or access requests.
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3.5 text-xs ${
                msg.role === "user"
                  ? "ml-auto max-w-xl bg-indigo-600 text-white"
                  : "mr-auto max-w-2xl border border-slate-200 bg-slate-50 text-slate-800 space-y-2.5"
              }`}
            >
              {msg.role !== "user" && (
                <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                  <img
                    src="/gateweave-icon.png"
                    alt="GateWeave Bot"
                    className="h-5 w-5 rounded-md border border-slate-200 object-cover"
                  />
                  GateWeave Copilot
                </div>
              )}
              <div className="leading-relaxed whitespace-pre-wrap">{msg.content}</div>

              {Array.isArray(msg.references) && msg.references.length > 0 && (
                <div className="border-t border-slate-200 pt-2 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-600">Policy References</div>
                  {msg.references.map((ref: any, idx: number) => (
                    <div key={idx} className="text-[11px] text-slate-500">
                      • <span className="font-medium text-slate-700">{ref.title}</span> ({ref.source})
                    </div>
                  ))}
                </div>
              )}

              {msg.proposedAction && (
                <div className="rounded-lg border border-indigo-200 bg-white p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900">{msg.proposedAction.title}</span>
                    <StatusBadge value={msg.proposedAction.riskLevel} />
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {msg.proposedAction.reason} • Approval: {msg.proposedAction.requiredApproval}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        msg.proposedAction.actionType === "NAVIGATE_OFFBOARDING"
                          ? "/offboarding"
                          : "/access-requests"
                      )
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline cursor-pointer"
                  >
                    Open workflow
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {lastMeta?.limitations && (
        <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {lastMeta.limitations}
        </p>
      )}

      <form onSubmit={handleSend} className="flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask GateWeave AI Copilot..."
          className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={chatMutation.isPending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          {chatMutation.isPending ? "Thinking..." : "Send"}
        </button>
      </form>
    </div>
  );
}
