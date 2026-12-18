import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowDown,
  ArrowRight,
  BadgeCheck,
  Check,
  ChevronRight,
  ClipboardCheck,
  GitBranch,
  KeyRound,
  Menu,
  ShieldCheck,
  UserRoundCog,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const journey = [
  { number: "01", title: "See the full picture", copy: "Bring employee details, access, devices, and licenses together." },
  { number: "02", title: "Understand the impact", copy: "Review connected resources and the actions a transition may affect." },
  { number: "03", title: "Route for approval", copy: "Keep manager and IT sign-offs attached to the same plan." },
  { number: "04", title: "Verify every step", copy: "Track execution evidence and manual follow-up in one workflow." },
];

const capabilities = [
  {
    icon: UserRoundCog,
    title: "Employee context",
    copy: "See lifecycle status, reporting lines, assigned equipment, application access, and licenses from one profile.",
  },
  {
    icon: KeyRound,
    title: "Access governance",
    copy: "Make access requests and offboarding plans visible alongside risk, approval state, and evidence.",
  },
  {
    icon: ClipboardCheck,
    title: "Accountable changes",
    copy: "Keep human approval in the loop before controlled actions move to execution and verification.",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const rootRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const workspacePath = user ? "/dashboard" : "/login";
  const workspaceLabel = user ? "Open workspace" : "Sign in";
  const integrationsPath = user ? "/integrations" : "/login";

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const context = gsap.context(() => {
        gsap.from(".hero-entrance", {
          y: 22,
          opacity: 0,
          duration: 0.8,
          stagger: 0.1,
          ease: "power2.out",
          clearProps: "all",
        });

        gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((element) => {
          gsap.from(element, {
            y: 28,
            opacity: 0,
            duration: 0.7,
            ease: "power2.out",
            clearProps: "all",
            scrollTrigger: { trigger: element, start: "top 88%", once: true },
          });
        });

        gsap.from(".workflow-preview-line", {
          scaleY: 0,
          transformOrigin: "top center",
          duration: 0.8,
          delay: 0.5,
          ease: "power2.out",
        });

        gsap.from(".workflow-steps-line", {
          scaleY: 0,
          transformOrigin: "top center",
          duration: 1.1,
          ease: "power2.out",
          scrollTrigger: { trigger: ".workflow-steps", start: "top 78%", once: true },
        });
      }, rootRef);
      return () => context.revert();
    });

    return () => media.revert();
  }, []);

  const closeMenu = () => setMenuOpen(false);

  return (
    <main ref={rootRef} className="min-h-screen overflow-hidden bg-[#f6f7fb] text-slate-950 selection:bg-indigo-100 selection:text-indigo-950">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-[#f6f7fb]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8 lg:px-12">
          <Link to="/" className="flex items-center gap-3" aria-label="GateWeave AI home" onClick={closeMenu}>
            <img src="/gateweave-icon.png" alt="" className="h-9 w-9 rounded-xl object-cover" />
            <span>
              <span className="block text-sm font-semibold tracking-tight">GateWeave AI</span>
              <span className="block text-[10px] tracking-[0.12em] text-slate-500">PEOPLE &amp; ACCESS</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <nav className={`${menuOpen ? "absolute inset-x-0 top-[71px] flex flex-col border-b border-slate-200 bg-[#f6f7fb] p-5 shadow-lg" : "hidden"} gap-5 md:static md:flex md:flex-row md:items-center md:border-0 md:bg-transparent md:p-0 md:shadow-none`}>
            <a href="#platform" onClick={closeMenu} className="text-sm text-slate-600 transition hover:text-slate-950">Platform</a>
            <a href="#how-it-works" onClick={closeMenu} className="text-sm text-slate-600 transition hover:text-slate-950">How it works</a>
            <a href="#integrations" onClick={closeMenu} className="text-sm text-slate-600 transition hover:text-slate-950">Integrations</a>
            <Link to={workspacePath} onClick={closeMenu} className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-700">
              {workspaceLabel}<ArrowRight className="h-4 w-4" />
            </Link>
          </nav>
        </div>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pt-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10 lg:px-12 lg:pb-28 lg:pt-24">
        <div className="hero-entrance relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-indigo-800 shadow-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
            Employee lifecycle &amp; access governance
          </div>
          <h1 className="max-w-2xl text-[2.8rem] font-semibold leading-[1.04] tracking-[-0.055em] text-slate-950 sm:text-6xl lg:text-[4.25rem]">
            People move.<br />
            <span className="text-indigo-700">Access stays</span> in view.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Coordinate onboarding, access decisions, and offboarding with the employee context and approvals in one place.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to={workspacePath} className="group inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-900/15 transition hover:-translate-y-0.5 hover:bg-indigo-700">
              {user ? "Open your workspace" : "Explore the workspace"}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#platform" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/70 px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-white">
              See the platform <ArrowDown className="h-4 w-4" />
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-700" /> Role-scoped workspace</span>
            <span className="hidden h-1 w-1 rounded-full bg-slate-300 sm:block" />
            <span>Human approval stays in the loop</span>
          </div>
        </div>

        <div className="hero-entrance relative mx-auto w-full max-w-[620px] lg:ml-auto">
          <div className="absolute -inset-5 rounded-[2rem] bg-indigo-200/35 blur-2xl" />
          <div className="relative rounded-[1.5rem] border border-slate-200 bg-white p-3 shadow-[0_32px_90px_-45px_rgba(30,41,59,.42)] sm:p-4">
            <div className="flex items-center justify-between border-b border-slate-100 px-3 pb-3 pt-1 sm:px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700"><GitBranch className="h-4 w-4" /></div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Offboarding workflow</div>
                  <div className="text-[10px] text-slate-500">Illustrative workflow view</div>
                </div>
              </div>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[10px] font-semibold text-indigo-800">WORKFLOW PREVIEW</span>
            </div>

            <div className="grid gap-3 p-2 sm:grid-cols-[1.05fr_.95fr] sm:p-3">
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-[#f8f9fc] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-medium text-slate-500">EMPLOYEE</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">Rahul Mehta</p>
                      <p className="text-[11px] text-slate-500">Engineering · Senior Software Engineer</p>
                    </div>
                    <span className="rounded-md bg-rose-50 px-2 py-1 text-[10px] font-semibold text-rose-700">OFFBOARDING</span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3">
                    <div><p className="text-[10px] text-slate-500">ACCESS</p><p className="mt-0.5 text-xs font-semibold text-slate-800">Review</p></div>
                    <div><p className="text-[10px] text-slate-500">HARDWARE</p><p className="mt-0.5 text-xs font-semibold text-slate-800">Return</p></div>
                    <div><p className="text-[10px] text-slate-500">LICENSES</p><p className="mt-0.5 text-xs font-semibold text-slate-800">Reclaim</p></div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800">Connected footprint</p>
                    <span className="text-[10px] text-slate-400">SANDBOX DATA</span>
                  </div>
                  <div className="space-y-2">
                    {[
                      ["GH", "GitHub", "Repository access"],
                      ["GD", "Google Drive", "Document ownership"],
                      ["HW", "Hardware", "Assigned device"],
                    ].map(([symbol, name, detail]) => (
                      <div key={name} className="flex items-center gap-2.5 rounded-lg bg-slate-50 px-2.5 py-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-[9px] font-bold text-slate-600">{symbol}</span>
                        <div className="min-w-0 flex-1"><p className="truncate text-[11px] font-medium text-slate-800">{name}</p><p className="truncate text-[10px] text-slate-500">{detail}</p></div>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-800">Approval path</p>
                  <BadgeCheck className="h-4 w-4 text-indigo-600" />
                </div>
                <div className="relative mt-4 flex-1 space-y-5">
                <div className="workflow-preview-line absolute bottom-5 left-[13px] top-4 w-px origin-top bg-slate-200" />
                  {[
                    ["01", "Footprint scan", "Review connected accounts"],
                    ["02", "Manager approval", "Knowledge transfer"],
                    ["03", "IT approval", "Access actions"],
                    ["04", "Verify completion", "Evidence recorded"],
                  ].map(([number, title, note], index) => (
                    <div key={number} className="relative flex gap-3">
                      <span className={`relative z-10 flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold ${index < 2 ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-500"}`}>{number}</span>
                      <div className="pt-0.5"><p className="text-[11px] font-semibold text-slate-800">{title}</p><p className="mt-0.5 text-[10px] leading-4 text-slate-500">{note}</p></div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2.5 text-[10px] leading-4 text-indigo-900">
                  Controlled actions wait for required approvals before execution.
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-b-xl border-t border-slate-100 px-3 py-2.5 text-[10px] text-slate-500 sm:px-4">
              <span>Employee context · action plan · evidence</span>
              <span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-indigo-500" /> GateWeave workspace</span>
            </div>
          </div>
        </div>
      </section>

      <section id="platform" className="scroll-mt-24 border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-end" data-reveal>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-indigo-700">ONE CONNECTED WORKSPACE</p>
              <h2 className="mt-4 max-w-xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">The employee record is where the work begins.</h2>
            </div>
            <p className="max-w-2xl text-base leading-7 text-slate-600 lg:justify-self-end">
              Lifecycle changes touch identity, tools, devices, and data. GateWeave keeps that context close to the decisions and follow-through.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-3 lg:mt-14">
            {capabilities.map(({ icon: Icon, title, copy }, index) => (
              <article key={title} data-reveal className="group rounded-2xl border border-slate-200 bg-[#fbfcfe] p-6 transition hover:-translate-y-1 hover:border-indigo-200 hover:bg-white hover:shadow-[0_18px_45px_-30px_rgba(49,46,129,.3)] sm:p-7">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 transition group-hover:bg-indigo-600 group-hover:text-white"><Icon className="h-5 w-5" /></span>
                <p className="mt-7 text-xs font-medium text-slate-400">0{index + 1}</p>
                <h3 className="mt-1 text-lg font-semibold tracking-tight text-slate-900">{title}</h3>
                <p className="mt-3 text-sm leading-6 text-slate-600">{copy}</p>
                <a href="#how-it-works" className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">See the workflow <ChevronRight className="h-3.5 w-3.5" /></a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 bg-[#111b37] text-white">
        <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:px-12 lg:py-24">
          <div data-reveal className="lg:sticky lg:top-32 lg:self-start">
            <p className="text-xs font-semibold tracking-[0.14em] text-indigo-200">A CONTROLLED LIFECYCLE</p>
            <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">Clear steps. Shared ownership. Verifiable outcomes.</h2>
            <p className="mt-5 max-w-lg text-sm leading-6 text-slate-300">
              Keep HR, managers, and IT aligned from the first footprint review through final verification.
            </p>
            <Link to={workspacePath} className="mt-8 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-4 py-3 text-sm font-medium text-white transition hover:bg-white/10">
              {user ? "Go to workspace" : "View the workspace"}<ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="workflow-steps relative space-y-0" data-reveal>
            <div className="workflow-steps-line absolute bottom-10 left-[19px] top-10 w-px origin-top bg-indigo-300/25" />
            {journey.map((step, index) => (
              <article key={step.number} className="relative flex gap-5 border-b border-white/10 py-7 first:pt-1 last:border-0 sm:gap-7 sm:py-9">
                <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${index === 0 ? "border-indigo-300 bg-indigo-500 text-white" : "border-white/20 bg-[#111b37] text-indigo-100"}`}>{step.number}</span>
                <div className="pt-1">
                  <h3 className="text-lg font-semibold tracking-tight">{step.title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">{step.copy}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="integrations" className="scroll-mt-24 bg-[#f6f7fb]">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:px-12 lg:py-20">
          <div className="grid gap-8 md:grid-cols-[.8fr_1.2fr] md:items-center" data-reveal>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-indigo-700">CONNECTED SYSTEMS</p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">Keep the people layer connected to the tools they use.</h2>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <p className="text-sm leading-6 text-slate-600">Review supported integrations and their execution mode before actions are planned. Sandbox adapters are clearly marked in the workspace.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["GitHub", "Google Drive", "Google Docs", "Google Workspace", "Slack", "Discord", "Jira"].map((provider) => (
                  <span key={provider} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700"><span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />{provider}</span>
                ))}
              </div>
              <Link to={integrationsPath} className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 transition hover:text-indigo-900">{user ? "Open integrations" : "Sign in to explore integrations"}<ArrowRight className="h-4 w-4" /></Link>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-8 lg:px-12 lg:pb-24" data-reveal>
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-7 rounded-3xl bg-indigo-600 px-7 py-10 text-white sm:px-10 lg:flex-row lg:items-center lg:px-14 lg:py-12">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-indigo-100">MAKE EVERY HANDOFF COUNT</p>
            <h2 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl">Bring employee change and access control into the same view.</h2>
          </div>
          <Link to={workspacePath} className="group inline-flex shrink-0 items-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-semibold text-indigo-800 transition hover:bg-indigo-50">
            {user ? "Open workspace" : "Sign in to explore"}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-7 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <div className="flex items-center gap-2.5">
            <img src="/gateweave-icon.png" alt="" className="h-7 w-7 rounded-lg object-cover" />
            <span className="font-semibold text-slate-700">GateWeave AI</span>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <span className="hidden sm:inline">Employee lifecycle &amp; access governance</span>
          </div>
          <div className="flex items-center gap-5">
            <a href="#platform" className="transition hover:text-slate-900">Platform</a>
            <Link to="/login" className="transition hover:text-slate-900">Sign in</Link>
            <span>Acme Technologies demo</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
