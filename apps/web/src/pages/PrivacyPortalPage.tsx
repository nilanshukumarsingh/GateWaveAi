import { ArrowLeft, CheckCircle2, Copy, LockKeyhole, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { privacyApi } from "../services/privacyService";

const REQUEST_TYPES = [
  ["ACCESS", "Access my personal data"],
  ["CORRECTION", "Correct personal data"],
  ["ERASURE", "Request erasure"],
  ["CONSENT_WITHDRAWAL", "Withdraw consent"],
  ["DATA_PORTABILITY", "Request a data copy"],
  ["PROCESSING_RESTRICTION", "Restrict processing"],
  ["GRIEVANCE", "Raise a privacy concern"],
];

export function PrivacyPortalPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [form, setForm] = useState({
    organizationSlug: "acme-technologies",
    requesterName: "",
    requesterEmail: "",
    subjectCategory: "FORMER_EMPLOYEE",
    requestType: "ACCESS",
    description: "",
    framework: "INTERNAL_TARGET",
    correctionField: "phone",
    correctionValue: "",
    privacyNoticeAccepted: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [tracking, setTracking] = useState({ reference: "", trackingToken: "" });
  const [tracked, setTracked] = useState<any>(null);
  const [verifying, setVerifying] = useState(false);
  const [verifiedMessage, setVerifiedMessage] = useState("");
  const processedVerificationToken = useRef<string | null>(null);

  useEffect(() => {
    const token = searchParams.get("verifyToken");
    if (!token || processedVerificationToken.current === token) return;
    processedVerificationToken.current = token;
    setVerifying(true);
    void privacyApi.verifyEmail(token)
      .then((res) => setVerifiedMessage(res.message))
      .catch((e) => setError(e?.response?.data?.error?.message ?? "This verification link is invalid or expired."))
      .finally(() => {
        setVerifying(false);
        setSearchParams({}, { replace: true });
      });
  }, [searchParams, setSearchParams]);

  const setField = (name: string, value: string | boolean) => setForm((current) => ({ ...current, [name]: value }));

  const submitRequest = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await privacyApi.submit({
        ...form,
        correctionField: form.requestType === "CORRECTION" ? form.correctionField : undefined,
        correctionValue: form.requestType === "CORRECTION" ? form.correctionValue : undefined,
      });
      setResult(response);
      setTracking({ reference: response.reference, trackingToken: response.trackingToken });
    } catch (e: any) {
      setError(e?.response?.data?.error?.message ?? "We could not submit this request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const trackRequest = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    try {
      setTracked(await privacyApi.track(tracking.reference.trim(), tracking.trackingToken.trim()));
    } catch (e: any) {
      setTracked(null);
      setError(e?.response?.data?.error?.message ?? "Request not found or tracking credentials are invalid.");
    }
  };

  const copyTracking = async () => {
    await navigator.clipboard.writeText(`${tracking.reference}\n${tracking.trackingToken}`);
    setVerifiedMessage("Reference and tracking key copied. Keep them private; the key is shown only once.");
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" className="flex items-center gap-3">
            <img src="/gateweave-icon.png" alt="" className="h-9 w-9 rounded-xl border border-slate-200" />
            <span className="text-sm font-semibold tracking-tight">GateWeave <span className="text-indigo-600">Privacy</span></span>
          </Link>
          <Link to="/login" className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> Staff sign in</Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_350px] lg:py-12">
        <section>
          <div className="mb-6 flex items-center gap-2 text-xs font-semibold text-indigo-700"><ShieldCheck className="h-4 w-4" /> PRIVACY REQUEST PORTAL</div>
          <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">How can we help with your personal data?</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">Send a request to Acme Technologies’ privacy team. We’ll confirm your email and review your identity before sharing or changing personal data.</p>

          {verifying && <div role="status" className="mt-5 rounded-xl border border-indigo-100 bg-indigo-50 px-4 py-3 text-sm text-indigo-800">Confirming your email address…</div>}
          {verifiedMessage && <div role="status" className="mt-5 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{verifiedMessage}</div>}
          {error && <div role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

          {result ? (
            <section className="mt-7 rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm" aria-live="polite">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <h2 className="mt-3 text-xl font-semibold">Your request is in the queue</h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">{result.message}</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Request reference</div><div className="mt-1 font-mono text-sm font-semibold">{result.reference}</div></div>
                <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Secure tracking key</div><div className="mt-1 break-all font-mono text-xs">{result.trackingToken}</div></div>
              </div>
              <button type="button" onClick={() => void copyTracking()} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium hover:bg-slate-50"><Copy className="h-4 w-4" /> Copy tracking details</button>
              {result.developmentVerificationUrl && <a href={result.developmentVerificationUrl} className="ml-3 inline-flex rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700">Verify email · local demo</a>}
              <p className="mt-4 text-xs leading-5 text-slate-500">Save the tracking key somewhere private. Request details cannot be viewed with the reference number alone.</p>
            </section>
          ) : (
            <form onSubmit={submitRequest} className="mt-7 space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">Full name<input required minLength={2} maxLength={120} value={form.requesterName} onChange={(e) => setField("requesterName", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" autoComplete="name" /></label>
                <label className="block text-sm font-medium text-slate-700">Email address<input required type="email" maxLength={254} value={form.requesterEmail} onChange={(e) => setField("requesterEmail", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" autoComplete="email" /></label>
                <label className="block text-sm font-medium text-slate-700">Your relationship to Acme<select value={form.subjectCategory} onChange={(e) => setField("subjectCategory", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"><option value="EMPLOYEE">Employee</option><option value="FORMER_EMPLOYEE">Former employee</option><option value="CANDIDATE">Candidate</option><option value="CUSTOMER">Customer</option><option value="CONTRACTOR">Contractor</option><option value="VENDOR">Vendor</option></select></label>
                <label className="block text-sm font-medium text-slate-700">Request type<select value={form.requestType} onChange={(e) => setField("requestType", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500">{REQUEST_TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 sm:col-span-2"><div className="text-sm font-medium text-slate-700">Organization</div><div className="mt-1 text-sm text-slate-900">Acme Technologies</div><div className="mt-0.5 text-xs font-normal text-slate-500">Requests are routed to this organization’s privacy team.</div></div>
                <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Framework or organization policy<select value={form.framework} onChange={(e) => setField("framework", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500"><option value="INTERNAL_TARGET">Organization review target (30 days)</option></select><span className="mt-1 block text-xs font-normal text-slate-500">The current 30-day target is an internal demonstration setting, not a statutory deadline. Jurisdiction-specific policies must be configured by your organization.</span></label>
              </div>
              {form.requestType === "CORRECTION" && <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium text-slate-700">Field to correct<select value={form.correctionField} onChange={(e) => setField("correctionField", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5"><option value="phone">Phone number</option><option value="phoneNumber">Phone number (alternate field)</option><option value="address">Address</option><option value="email">Email address</option></select></label><label className="text-sm font-medium text-slate-700">Correct value<input required maxLength={500} value={form.correctionValue} onChange={(e) => setField("correctionValue", e.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5" /></label></div>}
              <label className="block text-sm font-medium text-slate-700">Tell us what you need<textarea required minLength={10} maxLength={3000} rows={4} value={form.description} onChange={(e) => setField("description", e.target.value)} placeholder="Share enough detail to help us locate the relevant information. Please do not include passwords or government ID numbers." className="mt-1.5 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" /></label>
              <label className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600"><input type="checkbox" required checked={form.privacyNoticeAccepted} onChange={(e) => setField("privacyNoticeAccepted", e.target.checked)} className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600" /><span>I acknowledge the privacy notice and understand that we will use these details to process and verify my request.</span></label>
              <button disabled={submitting} type="submit" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-wait disabled:opacity-60 sm:w-auto">{submitting ? "Submitting securely…" : "Submit privacy request"}</button>
            </form>
          )}
        </section>

        <aside className="space-y-5 lg:pt-24">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-sm font-semibold"><LockKeyhole className="h-4 w-4 text-indigo-600" /> Track an existing request</div>
            <p className="mt-2 text-xs leading-5 text-slate-500">Both the reference and private tracking key are required. We never reveal request details from a reference alone.</p>
            <form onSubmit={trackRequest} className="mt-4 space-y-3">
              <label className="block text-xs font-medium text-slate-700">Request reference<input required value={tracking.reference} onChange={(e) => setTracking((x) => ({ ...x, reference: e.target.value }))} placeholder="DSAR-2026-AB12CD34" className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" /></label>
              <label className="block text-xs font-medium text-slate-700">Private tracking key<input required value={tracking.trackingToken} onChange={(e) => setTracking((x) => ({ ...x, trackingToken: e.target.value }))} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono" /></label>
              <button type="submit" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Check status</button>
            </form>
            {tracked && <div className="mt-4 rounded-lg border border-indigo-100 bg-indigo-50 p-3"><div className="font-mono text-xs font-semibold">{tracked.request.reference}</div><div className="mt-2 flex items-center justify-between gap-3"><span className="text-xs text-slate-600">Status</span><span className="text-xs font-semibold text-indigo-800">{tracked.request.status.replace(/_/g, " ")}</span></div><p className="mt-2 text-[11px] text-slate-500">Identity review: {tracked.request.identityStatus.replace(/_/g, " ")}</p></div>}
          </div>
          <div className="rounded-2xl bg-[#111b35] p-5 text-white">
            <div className="text-sm font-semibold">What happens next</div>
            <ol className="mt-4 space-y-3 text-xs leading-5 text-slate-300"><li><span className="mr-2 text-indigo-300">01</span>Confirm your email from the link we send.</li><li><span className="mr-2 text-indigo-300">02</span>A privacy reviewer checks the identity match.</li><li><span className="mr-2 text-indigo-300">03</span>We review configured sources and provide an update.</li></ol>
            <p className="mt-4 border-t border-white/10 pt-3 text-[11px] leading-5 text-slate-400">Available actions and deadlines depend on configured policy, source access, and applicable requirements.</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
