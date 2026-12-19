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
  Network,
  Menu,
  SearchCheck,
  ShieldCheck,
  UserRoundCog,
  UserRoundCheck,
  ListChecks,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { StringField } from "../components/ui/string-field";
import { AiOrchestrationOrbit } from "../components/ui/ai-orchestration-orbit";

const journey = [
  { number: "01", icon: SearchCheck, title: "See the full picture", copy: "Bring employee details, access, devices, and licenses together." },
  { number: "02", icon: Network, title: "Understand the impact", copy: "Review connected resources and the actions a transition may affect." },
  { number: "03", icon: UserRoundCheck, title: "Route for approval", copy: "Keep manager and IT sign-offs attached to the same plan." },
  { number: "04", icon: ListChecks, title: "Verify every step", copy: "Track execution evidence and manual follow-up in one workflow." },
];

const capabilities = [
  {
    icon: UserRoundCog,
    title: "Employee changes",
    copy: "Coordinate onboarding and offboarding with clear owners, dates, and handoffs for each employee.",
  },
  {
    icon: KeyRound,
    title: "Access & equipment",
    copy: "See the accounts, devices, and software licenses connected to each person before a change is made.",
  },
  {
    icon: ClipboardCheck,
    title: "Plans & approvals",
    copy: "Review the impact, route changes to managers and IT, and keep approval status with the plan.",
  },
  {
    icon: BadgeCheck,
    title: "Completion evidence",
    copy: "Track which steps are done, what still needs attention, and the evidence for each outcome.",
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const rootRef = useRef<HTMLElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"onboarding" | "offboarding">("offboarding");
  const isOnboarding = previewMode === "onboarding";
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

      <section className="relative mx-auto grid max-w-[1440px] items-center gap-14 px-5 pb-20 pt-16 sm:px-8 sm:pt-20 lg:min-h-[calc(100svh-72px)] lg:grid-cols-[.95fr_1.05fr] lg:gap-12 lg:px-12 lg:py-20 xl:gap-16">
        <div aria-hidden="true" className="absolute inset-y-0 left-1/2 z-0 w-screen -translate-x-1/2 overflow-hidden bg-[#090e20]">
          <div className="landing-grid absolute inset-0 opacity-35" />
          <div className="absolute -right-32 top-0 h-[620px] w-[780px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(94,79,255,.23),rgba(32,188,206,.08)_42%,transparent_72%)] blur-2xl" />
          <svg className="landing-orbit absolute -right-24 top-1/2 h-[540px] w-[640px] -translate-y-1/2 opacity-70" viewBox="0 0 640 520" fill="none">
            <defs><radialGradient id="signalGlow"><stop stopColor="#8077ff" stopOpacity=".26"/><stop offset="1" stopColor="#8077ff" stopOpacity="0"/></radialGradient><linearGradient id="orbitLine"><stop stopColor="#7883ff" stopOpacity="0"/><stop offset=".48" stopColor="#a5b4fc" stopOpacity=".5"/><stop offset="1" stopColor="#3dd6c6" stopOpacity="0"/></linearGradient></defs>
            <circle cx="340" cy="260" r="210" fill="url(#signalGlow)"/>
            <ellipse cx="340" cy="260" rx="235" ry="104" stroke="url(#orbitLine)" transform="rotate(-24 340 260)"/>
            <ellipse cx="340" cy="260" rx="235" ry="104" stroke="url(#orbitLine)" transform="rotate(34 340 260)"/>
            <ellipse cx="340" cy="260" rx="168" ry="190" stroke="#a5b4fc" strokeOpacity=".18"/>
            <circle cx="340" cy="260" r="5" fill="#b8c4ff"/><circle cx="340" cy="260" r="16" stroke="#b8c4ff" strokeOpacity=".5"/>
            <circle className="orbit-node orbit-node-a" cx="340" cy="55" r="5" fill="#66e4d4"/><circle className="orbit-node orbit-node-b" cx="544" cy="260" r="4" fill="#c4b5fd"/><circle className="orbit-node orbit-node-c" cx="185" cy="385" r="3.5" fill="#93c5fd"/>
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-[#090e20]/85" />
        </div>
        <div className="hero-entrance relative z-10">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-indigo-100 shadow-sm backdrop-blur">
            <UsersRound className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            Employee onboarding, offboarding &amp; access
          </div>
          <h1 className="max-w-2xl text-[2.8rem] font-semibold leading-[1.02] tracking-[-0.055em] text-white sm:text-6xl lg:text-[4.15rem] xl:text-[4.6rem]">
            Manage employee changes.<br />
            <span className="bg-gradient-to-r from-indigo-300 via-violet-200 to-teal-200 bg-clip-text text-transparent">Keep access in check.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
            GateWeave shows which accounts, devices, and software are tied to each employee, then helps HR and IT plan, approve, and track onboarding or offboarding in one workspace.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link to={workspacePath} className="group inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:-translate-y-0.5 hover:bg-indigo-400">
              {user ? "Open your workspace" : "Explore the workspace"}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <a href="#platform" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3.5 text-sm font-semibold text-slate-100 transition hover:border-white/30 hover:bg-white/10">
              See the platform <ArrowDown className="h-4 w-4" />
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-teal-300" /> Accounts, devices &amp; licenses in one view</span>
            <span className="hidden h-1 w-1 rounded-full bg-slate-600 sm:block" />
            <span>Manager and IT approvals before execution</span>
          </div>
        </div>

        <div className="hero-entrance relative z-10 mx-auto w-full max-w-[700px] lg:ml-auto">
          <div className="absolute -inset-5 rounded-[2rem] bg-indigo-400/20 blur-2xl" />
          <div className="relative rounded-[1.5rem] border border-white/15 bg-white p-3 shadow-[0_40px_100px_-42px_rgba(0,0,0,.72)] sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-3 pb-3 pt-1 sm:px-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700"><GitBranch className="h-4 w-4" /></div>
                <div>
                  <div className="text-xs font-semibold text-slate-900">Employee lifecycle</div>
                  <div className="text-[10px] text-slate-500">Explore a workflow preview</div>
                </div>
              </div>
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Choose a workflow preview">
                {(["onboarding", "offboarding"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={previewMode === mode}
                    onClick={() => setPreviewMode(mode)}
                    className={`rounded-md px-2.5 py-1.5 text-[10px] font-semibold capitalize transition sm:px-3 ${previewMode === mode ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200" : "text-slate-500 hover:text-slate-800"}`}
                  >{mode}</button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 p-2 sm:grid-cols-[1.05fr_.95fr] sm:p-3">
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200 bg-[#f8f9fc] p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[10px] font-medium text-slate-500">EMPLOYEE</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{isOnboarding ? "New employee" : "Rahul Mehta"}</p>
                      <p className="text-[11px] text-slate-500">{isOnboarding ? "Product · Product Designer" : "Engineering · Senior Software Engineer"}</p>
                    </div>
                    <span className={`rounded-md px-2 py-1 text-[10px] font-semibold ${isOnboarding ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{isOnboarding ? "ONBOARDING" : "OFFBOARDING"}</span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200 pt-3">
                    <div><p className="text-[10px] text-slate-500">ACCESS</p><p className="mt-0.5 text-xs font-semibold text-slate-800">{isOnboarding ? "Provision" : "Review"}</p></div>
                    <div><p className="text-[10px] text-slate-500">HARDWARE</p><p className="mt-0.5 text-xs font-semibold text-slate-800">{isOnboarding ? "Prepare" : "Return"}</p></div>
                    <div><p className="text-[10px] text-slate-500">LICENSES</p><p className="mt-0.5 text-xs font-semibold text-slate-800">{isOnboarding ? "Assign" : "Reclaim"}</p></div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-800">{isOnboarding ? "Planned entitlements" : "Connected footprint"}</p>
                    <span className="text-[10px] text-slate-400">PREVIEW DATA</span>
                  </div>
                  <div className="space-y-2">
                    {(isOnboarding
                      ? [["GH", "GitHub", "Planned repository access"], ["GD", "Google Drive", "Starter documents"], ["HW", "Hardware", "Device preparation"]]
                      : [["GH", "GitHub", "Repository access"], ["GD", "Google Drive", "Document ownership"], ["HW", "Hardware", "Assigned device"]]
                    ).map(([symbol, name, detail]) => (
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
                  {(isOnboarding
                    ? [["01", "Footprint scan", "Review requested access"], ["02", "Manager approval", "Confirm role and needs"], ["03", "IT setup", "Prepare accounts and equipment"], ["04", "Verify readiness", "Record completion"]]
                    : [["01", "Footprint scan", "Review connected accounts"], ["02", "Manager approval", "Knowledge transfer"], ["03", "IT approval", "Review access actions"], ["04", "Verify completion", "Record evidence"]]
                  ).map(([number, title, note], index) => (
                    <div key={number} className="relative flex gap-3">
                      <span className={`relative z-10 flex h-[27px] w-[27px] shrink-0 items-center justify-center rounded-full border text-[9px] font-semibold ${index < 2 ? "border-indigo-200 bg-indigo-50 text-indigo-700" : "border-slate-200 bg-white text-slate-500"}`}>{number}</span>
                      <div className="pt-0.5"><p className="text-[11px] font-semibold text-slate-800">{title}</p><p className="mt-0.5 text-[10px] leading-4 text-slate-500">{note}</p></div>
                    </div>
                  ))}
                </div>
                <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2.5 text-[10px] leading-4 text-indigo-900">
                  {isOnboarding ? "Provisioning waits for the required approvals." : "Access changes wait for the required approvals."}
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
        <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
          <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-end" data-reveal>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-indigo-700">WHAT GATEWEAVE DOES</p>
              <h2 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl lg:text-5xl">One place to manage people, access, and the work between them.</h2>
            </div>
            <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg sm:leading-8 lg:justify-self-end">
              When someone joins or leaves, GateWeave brings their work accounts, equipment, software, approvals, and follow-up into a single employee workflow.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:mt-16 xl:grid-cols-4">
            {capabilities.map(({ icon: Icon, title, copy }) => (
              <article key={title} data-reveal className="group rounded-2xl border border-slate-200 bg-[#fbfcfe] p-6 transition hover:-translate-y-1 hover:border-indigo-200 hover:bg-white hover:shadow-[0_18px_45px_-30px_rgba(49,46,129,.3)] sm:p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 transition group-hover:bg-indigo-600 group-hover:text-white"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-6 text-xl font-semibold tracking-tight text-slate-900">{title}</h3>
                <p className="mt-3 text-[15px] leading-7 text-slate-600">{copy}</p>
                <a href="#how-it-works" className="mt-6 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">See the workflow <ChevronRight className="h-3.5 w-3.5" /></a>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-24 border-y border-indigo-100 bg-[#f0f2fb] text-slate-950">
        <div className="mx-auto grid max-w-[1440px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:px-12 lg:py-28">
          <div data-reveal className="lg:sticky lg:top-32 lg:self-start">
            <p className="text-xs font-semibold tracking-[0.14em] text-indigo-700">A CONTROLLED LIFECYCLE</p>
            <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl lg:text-5xl">From employee context to verified change.</h2>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">
              HR, managers, and IT can follow the same handoff, with approvals and completion status visible at each step.
            </p>
            <Link to={workspacePath} className="mt-8 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm transition hover:border-indigo-300 hover:text-indigo-700">
              {user ? "Go to workspace" : "View the workspace"}<ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="workflow-steps relative space-y-0" data-reveal>
            <div className="workflow-steps-line absolute bottom-10 left-[19px] top-10 w-px origin-top bg-indigo-300" />
            {journey.map((step, index) => (
              <article key={step.number} className="relative flex gap-5 border-b border-slate-200 py-7 first:pt-1 last:border-0 sm:gap-7 sm:py-9">
                <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${index === 0 ? "border-indigo-500 bg-indigo-600 text-white" : "border-indigo-200 bg-white text-indigo-700"}`}>{step.number}</span>
                <div className="pt-1">
                  <h3 className="flex items-center gap-2.5 text-lg font-semibold tracking-tight"><step.icon className="h-4 w-4 text-indigo-600" aria-hidden="true" />{step.title}</h3>
                  <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{step.copy}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="integrations" className="scroll-mt-24 bg-[#f6f7fb]">
        <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
          <div className="grid gap-10 md:grid-cols-[.72fr_1.28fr] md:items-center lg:gap-14" data-reveal>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-indigo-700">CONNECTED SYSTEMS</p>
              <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-[-0.04em] sm:text-4xl lg:text-5xl">Connect employee records to the tools they use.</h2>
              <p className="mt-5 text-base leading-7 text-slate-600">Bring connected apps, employee accounts, devices, and approvals into the same transition workflow. Sandbox integrations are clearly marked before actions are planned.</p>
              <Link to={integrationsPath} className="mt-7 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-900">{user ? "Open integrations" : "Sign in to explore integrations"}<ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="rounded-3xl border border-slate-200 bg-white p-2 shadow-[0_24px_70px_-45px_rgba(30,41,90,.36)] sm:p-5">
              <AiOrchestrationOrbit />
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

      <footer className="border-t border-white/10 bg-[#090e20] text-white">
        <StringField
          color="#9286ff"
          lineColor="#a6b3d5"
          lineOpacity={0.055}
          sparkColor="#67e8d4"
          gap={30}
          reach={76}
          push={8}
          glow={0.65}
          particles={4}
          speed={0.65}
          ambient={false}
          className="bg-[#090e20] [&>canvas]:z-0"
        >
          <div className="relative z-10 mx-auto max-w-7xl px-5 pb-6 pt-11 sm:px-8 sm:pt-14 lg:px-12">
            <div className="grid gap-10 border-b border-white/10 pb-10 sm:grid-cols-2 lg:grid-cols-[1.25fr_.75fr_.75fr] lg:gap-14 lg:pb-12">
              <div className="max-w-sm">
                <Link to="/" className="inline-flex items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300" aria-label="GateWeave AI home">
                  <img src="/gateweave-icon.png" alt="" className="h-10 w-10 rounded-xl object-cover" />
                  <span>
                    <span className="block text-sm font-semibold tracking-tight text-white">GateWeave AI</span>
                    <span className="mt-0.5 block text-[10px] tracking-[0.12em] text-slate-400">PEOPLE &amp; ACCESS</span>
                  </span>
                </Link>
                <p className="mt-5 text-sm leading-6 text-slate-300">
                  Keep employee changes, access decisions, and approvals connected in one workspace.
                </p>
                <Link to={workspacePath} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-sm font-medium text-white transition hover:border-indigo-300/60 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">
                  {user ? "Open workspace" : "Explore the workspace"}<ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <nav aria-label="Product" className="space-y-3 text-sm">
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Product</h2>
                <a href="#platform" className="block w-fit text-slate-200 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">Platform</a>
                <a href="#how-it-works" className="block w-fit text-slate-200 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">How it works</a>
                <a href="#integrations" className="block w-fit text-slate-200 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">Integrations</a>
              </nav>

              <nav aria-label="Workspace" className="space-y-3 text-sm">
                <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Workspace</h2>
                <Link to={workspacePath} className="block w-fit text-slate-200 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">{user ? "Go to dashboard" : "Sign in"}</Link>
                <Link to={integrationsPath} className="block w-fit text-slate-200 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">Integration hub</Link>
                <Link to={user ? "/copilot" : "/login"} className="block w-fit text-slate-200 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">AI Copilot</Link>
              </nav>
            </div>

            <div className="flex flex-col gap-2 pt-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
              <span>© {new Date().getFullYear()} GateWeave AI</span>
              <span>Acme Technologies · Demo environment</span>
            </div>
          </div>
        </StringField>
        <section aria-label="A team working together" className="people-crowd-scene relative isolate flex h-[210px] items-center overflow-hidden border-t border-slate-200/80 bg-[#eef0f7] sm:h-[240px]">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_7%,black_93%,transparent)]">
            <div className="absolute inset-x-0 top-0 h-1/2 overflow-hidden">
              <div className="people-crowd-track people-crowd-track-left flex h-full w-max items-start">
                {Array.from({ length: 6 }, (_, index) => (
                  <img key={index} src="/people-crowd-strip.webp" alt="" className="h-[120px] w-auto max-w-none select-none object-contain object-top sm:h-[148px]" draggable="false" />
                ))}
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden">
              <div className="people-crowd-track people-crowd-track-right flex h-full w-max items-end">
                {Array.from({ length: 6 }, (_, index) => (
                  <img key={index} src="/people-crowd-strip-lower.webp" alt="" className="h-[120px] w-auto max-w-none select-none object-contain object-bottom sm:h-[148px]" draggable="false" />
                ))}
              </div>
            </div>
            <div className="absolute inset-0 bg-gradient-to-b from-white/25 via-transparent to-white/20" />
          </div>
          <div className="relative z-10 mx-auto w-full max-w-4xl px-5 sm:px-8">
            <div className="mx-auto flex max-w-2xl flex-col items-start justify-between gap-4 rounded-2xl border border-white/15 bg-[#0b1227]/95 px-5 py-4 text-white shadow-[0_24px_60px_-28px_rgba(15,23,42,.65)] backdrop-blur-md sm:flex-row sm:items-center sm:px-6 sm:py-5">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-teal-200">People operations, connected</p>
                <h2 className="mt-1 text-base font-semibold tracking-tight sm:text-lg">One transition. Every team in view.</h2>
              </div>
              <a href="#how-it-works" className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-300">
                See the workflow <ArrowRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </section>
      </footer>
    </main>
  );
}
