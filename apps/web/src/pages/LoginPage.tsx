import { Lock, LogIn, ShieldCheck, UserCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";

const DEMO_ACCOUNTS = [
  {
    role: "Organization Admin",
    name: "Vikram Malhotra",
    email: "vikram.admin@acme.test",
  },
  {
    role: "HR Admin",
    name: "Neha Gupta",
    email: "neha.hr@acme.test",
  },
  {
    role: "IT Admin",
    name: "Kabir Singh",
    email: "kabir.it@acme.test",
  },
  {
    role: "Manager",
    name: "Priya Nair",
    email: "priya.manager@acme.test",
  },
  {
    role: "Employee",
    name: "Rohan Verma",
    email: "rohan.verma@acme.test",
  },
] as const;

const DEMO_DEV_PASSWORD = "GateWeaveDemo@2026";

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setSubmitting(true);
    try {
      const authenticated = await login(targetEmail, targetPassword);
      toast.success(`Signed in as ${authenticated.fullName} (${authenticated.role})`);
      navigate("/", { replace: true });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Authentication failed. Check credentials.";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-4xl grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-white">GateWeave AI</h1>
              <p className="text-xs text-slate-400">Acme Technologies • Phase 2 Auth Test</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-300 mb-1.5">
                Work Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@acme.test"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            Sessions use HTTP-only cookies verified on the backend.
          </p>
        </section>

        {import.meta.env.DEV && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
            <div className="flex items-center gap-2 text-sm font-semibold text-white mb-2">
              <UserCheck className="h-4 w-4 text-emerald-400" />
              Development Demo Accounts
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Each button authenticates through <code className="text-slate-300">POST /api/v1/auth/login</code>.
            </p>

            <div className="space-y-2.5">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => performLogin(acct.email, DEMO_DEV_PASSWORD)}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-4 py-3 text-left hover:border-indigo-500/50 hover:bg-slate-900 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-100">{acct.name}</div>
                    <div className="text-xs text-slate-400">{acct.email}</div>
                  </div>
                  <span className="rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-indigo-300">
                    {acct.role}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
