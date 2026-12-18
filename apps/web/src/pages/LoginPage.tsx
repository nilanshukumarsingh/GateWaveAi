import { Lock, LogIn, ShieldCheck, UserCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "../context/AuthContext";

const DEMO_ACCOUNTS = [
  { role: "ORG_ADMIN", label: "Organization Admin", name: "Vikram Malhotra", email: "vikram.admin@acme.test" },
  { role: "HR_ADMIN", label: "HR Admin", name: "Neha Gupta", email: "neha.hr@acme.test" },
  { role: "IT_ADMIN", label: "IT Admin", name: "Kabir Singh", email: "kabir.it@acme.test" },
  { role: "MANAGER", label: "Manager", name: "Priya Nair", email: "priya.manager@acme.test" },
  { role: "EMPLOYEE", label: "Employee", name: "Rohan Verma", email: "rohan.verma@acme.test" },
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
      toast.success(`Signed in as ${authenticated.fullName}`);
      navigate("/", { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-4xl grid gap-6 md:grid-cols-2 items-start">
        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-slate-900">GateWeave AI</h1>
              <p className="text-xs text-slate-500">
                Every employee. Every permission. Accounted for.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-xs font-medium text-slate-700 mb-1.5">
                Work email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@acme.test"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-xs font-medium text-slate-700 mb-1.5">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {submitting ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5" />
            HTTP-only session cookies verified against PostgreSQL on each request.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-1">
            <UserCheck className="h-4 w-4 text-indigo-600" />
            Demo Role Accounts (Acme Technologies)
          </div>
          <p className="text-xs text-slate-500 mb-4">
            Each button authenticates through <code className="text-slate-700">POST /api/v1/auth/login</code>.
          </p>

          <div className="space-y-2">
            {DEMO_ACCOUNTS.map((acct) => (
              <button
                key={acct.email}
                type="button"
                disabled={submitting}
                onClick={() => performLogin(acct.email, DEMO_DEV_PASSWORD)}
                className="w-full flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-left hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <div>
                  <div className="text-sm font-medium text-slate-900">{acct.name}</div>
                  <div className="text-xs text-slate-500">{acct.email}</div>
                </div>
                <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-indigo-700">
                  {acct.label}
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
