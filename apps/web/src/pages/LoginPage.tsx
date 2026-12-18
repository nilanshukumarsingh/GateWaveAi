import { ArrowRight, Check, Lock, LogIn } from "lucide-react";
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

const PRODUCT_POINTS = [
  "Follow employee status from onboarding through offboarding",
  "Review access, devices, and software in one profile",
  "Keep approvals and audit activity visible to the right teams",
];

export function LoginPage() {
  const { user, isLoading, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3f5fa] px-4 text-sm text-slate-600">
        Checking your session…
      </main>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setSubmitting(true);
    try {
      const authenticated = await login(targetEmail, targetPassword);
      toast.success(`Signed in as ${authenticated.fullName}`);
      navigate("/dashboard", { replace: true });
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
    <main className="min-h-screen bg-[#f3f5fa] px-4 py-6 text-slate-900 sm:px-6 sm:py-10">
      <div className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_24px_70px_-36px_rgba(15,23,42,0.3)] md:min-h-[680px] md:grid-cols-[0.92fr_1.08fr]">
        <section className="order-2 relative flex flex-col justify-between overflow-hidden bg-[#111b37] p-7 text-white sm:p-10 md:order-1 lg:p-12">
          <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/10" />

          <div className="relative">
            <div className="flex items-center gap-3">
              <img
                src="/gateweave-icon.png"
                alt="GateWeave AI"
                className="h-11 w-11 rounded-xl border border-white/15 object-cover shadow-lg shadow-indigo-950/30"
              />
              <div>
                <div className="text-base font-semibold tracking-tight">GateWeave AI</div>
                <div className="text-xs text-slate-300">Acme Technologies</div>
              </div>
            </div>

            <div className="mt-14 max-w-lg sm:mt-20">
              <p className="mb-4 text-sm font-medium text-indigo-200">Employee lifecycle &amp; access governance</p>
              <h1 className="text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                Every employee. Every permission. Accounted for.
              </h1>
              <p className="mt-5 max-w-md text-sm leading-6 text-slate-300">
                Keep people, access, and handoffs in view from one secure workspace.
              </p>

              <ul className="mt-8 space-y-4">
                {PRODUCT_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm leading-5 text-slate-200">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/10 text-indigo-200">
                      <Check className="h-3 w-3" />
                    </span>
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <p className="relative mt-12 flex items-center gap-2 border-t border-white/10 pt-5 text-xs text-slate-300">
            <Lock className="h-3.5 w-3.5 text-indigo-200" />
            Role-scoped access with secure, HTTP-only sessions.
          </p>
        </section>

        <section className="order-1 flex flex-col justify-center p-6 sm:p-10 md:order-2 lg:px-14">
          <div className="mx-auto w-full max-w-md">
            <div className="mb-7">
              <p className="text-sm font-medium text-indigo-700">Welcome back</p>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">Sign in to your workspace</h2>
              <p className="mt-2 text-sm text-slate-500">Use your work account to continue.</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-700">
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
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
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
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:cursor-wait disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" />
                {submitting ? "Signing in…" : "Sign in"}
              </button>
            </form>

            <div className="my-7 flex items-center gap-3" aria-hidden="true">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">or explore a demo role</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.email}
                  type="button"
                  disabled={submitting}
                  onClick={() => performLogin(acct.email, DEMO_DEV_PASSWORD)}
                  className="group flex min-h-[68px] items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/60 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-800">{acct.name}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-slate-500">{acct.label}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
                </button>
              ))}
            </div>
            <p className="mt-4 text-center text-xs leading-5 text-slate-500">
              Demo accounts sign in through the same secure authentication flow.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
