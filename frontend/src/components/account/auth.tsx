"use client";
/** Part 7 auth pieces (§5.10): mobile OTP (demo provider shows its dev_code),
 *  email/phone + password, Google button that reports the backend's own
 *  configured/not-configured message. Guest cart is untouched by sign-in —
 *  it lives in localStorage, so it simply carries into the account. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorNote, InfoNote, PhoneField, errMsg, validBdPhone } from "@/components/checkout/shared";
import { useStore } from "@/context/StoreContext";
import { apiFetch, getPublicSettings } from "@/lib/api";
import type { AuthSession } from "@/lib/types";
import { Icon } from "../icons";
import { Button, Field } from "../ui";

/** Safe ?next= target: same-site paths only. */
export function nextPath(fallback = "/account") {
  if (typeof window === "undefined") return fallback;
  const n = new URLSearchParams(window.location.search).get("next") ?? "";
  return n.startsWith("/") && !n.startsWith("//") ? n : fallback;
}

export function useAuthSuccess() {
  const { setSession, toast, count } = useStore();
  const router = useRouter();
  return (s: AuthSession, verb = "Welcome back") => {
    if (!s?.token || !s?.customer) throw new Error("The server did not return a session. Please try again.");
    setSession(s);
    toast(`${verb}, ${s.customer.full_name?.split(" ")[0] ?? "there"}!${count ? " Your cart came with you." : ""}`);
    router.push(nextPath());
    router.refresh();
  };
}

export function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="bg-checkout">
      <div className="wrap py-8 md:py-14">
        <div className="mx-auto max-w-[460px]">
          <header className="mb-5 text-center">
            <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white">
              <Icon name="leaf" size={27} />
            </span>
            <h1 className="text-2xl font-bold text-ink">{title}</h1>
            <span className="mx-auto mt-2 block h-[3px] w-12 rounded-full bg-primary" />
            <p className="mt-2.5 text-muted">{subtitle}</p>
          </header>
          <div className="rounded-card-lg border border-line bg-white p-5 shadow-card md:p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }: {
  tabs: { id: string; label: string }[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <div className="mb-5 grid grid-cols-2 gap-1 rounded-[9px] bg-input p-1" role="tablist">
      {tabs.map(t => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={`cursor-pointer rounded-[7px] px-3 py-2 text-[13px] font-bold transition ${
            value === t.id ? "bg-white text-primary shadow-card" : "text-muted hover:text-ink"}`}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** OTP request -> verify. `withName` is the register variant. */
export function OtpForm({ withName = false }: { withName?: boolean }) {
  const done = useAuthSuccess();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<{ dev_code?: string; message?: string; provider?: string; expires_in_minutes?: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpEnabled, setOtpEnabled] = useState(true);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => { getPublicSettings().then(s => setOtpEnabled(s.auth?.otp_enabled !== false)).catch(() => {}); }, []);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function request() {
    if (!validBdPhone(phone)) { setError("Enter an 11-digit mobile number starting with 01."); return; }
    setBusy(true); setError("");
    try {
      const r = await apiFetch("/auth/otp/request", { method: "POST", body: { phone: `+88${phone}` } });
      setSent(r ?? {}); setCode(""); setCooldown(30);
    } catch (e) { setError(errMsg(e, "Could not send the code.")); }
    finally { setBusy(false); }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    if (!sent) return request();
    if (code.trim().length < 4) { setError("Enter the code we sent you."); return; }
    setBusy(true); setError("");
    try {
      const s = await apiFetch<AuthSession>("/auth/otp/verify", {
        method: "POST",
        body: { phone: `+88${phone}`, code: code.trim(), ...(name.trim() ? { full_name: name.trim() } : {}) },
      });
      done(s, withName ? "Welcome to Natural Bazar" : "Welcome back");
    } catch (err) { setError(errMsg(err, "That code did not work.")); }
    finally { setBusy(false); }
  }

  if (!otpEnabled) return <InfoNote>Mobile OTP sign-in is switched off in store settings. Use your email or phone and password instead.</InfoNote>;
  return (
    <form onSubmit={verify} className="space-y-4" noValidate>
      {error && <ErrorNote>{error}</ErrorNote>}
      {withName && (
        <Field label="Full Name">
          <input className="input" autoComplete="name" placeholder="Your full name"
            value={name} onChange={e => setName(e.target.value)} />
        </Field>
      )}
      <Field label="Mobile Number *">
        <PhoneField required value={phone} onChange={v => { setPhone(v); if (sent) { setSent(null); setCode(""); } }} />
      </Field>
      {sent && (
        <>
          {sent.dev_code
            ? (
              <div className="rounded-md border border-combo bg-cream px-3 py-2.5 text-[13px]">
                <b className="text-ink">Demo OTP — no SMS was sent.</b>{" "}
                Your code is <b className="text-base tracking-[0.2em] text-primary">{sent.dev_code}</b>
                {sent.expires_in_minutes ? ` (valid ${sent.expires_in_minutes} minutes)` : ""}.{" "}
                <button type="button" className="cursor-pointer font-bold text-primary hover:underline"
                  onClick={() => setCode(String(sent.dev_code))}>Fill it in</button>
                <span className="mt-1 block text-xs text-muted">
                  This only appears while the OTP provider is “demo” and the backend is in debug mode.
                </span>
              </div>
            )
            : <InfoNote>{sent.message || `We sent a code to +88${phone}${sent.expires_in_minutes ? ` — it is valid for ${sent.expires_in_minutes} minutes` : ""}.`}</InfoNote>}
          <Field label="Verification Code *">
            <input className="input text-center text-lg font-bold tracking-[0.35em]" inputMode="numeric"
              autoComplete="one-time-code" placeholder="••••••" autoFocus value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))} />
          </Field>
        </>
      )}
      <Button type="submit" disabled={busy} className="h-11 w-full !text-[15px]">
        {busy ? "Please wait…" : sent ? "Verify & Continue" : "Send Code"}
      </Button>
      {sent && (
        <p className="text-center text-[13px] text-muted">
          Didn&apos;t get it?{" "}
          <button type="button" disabled={busy || cooldown > 0} onClick={request}
            className="cursor-pointer font-bold text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted">
            {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
          </button>
        </p>
      )}
    </form>
  );
}

/** Google: asks the backend; shows its configure-me message verbatim. */
export function GoogleButton() {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 text-xs text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
      <button type="button" disabled={busy}
        className="flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-[7px] border border-line bg-white text-sm font-semibold text-ink transition hover:border-primary disabled:cursor-not-allowed disabled:text-muted"
        onClick={async () => {
          setBusy(true); setMsg("");
          try {
            const r = await apiFetch<{ configured?: boolean; message?: string; redirect_url?: string; url?: string }>("/auth/google");
            const url = r?.redirect_url ?? r?.url;
            if (r?.configured && url) { window.location.href = url; return; }
            setMsg(r?.message || "Google sign-in is not configured yet. Add the client ID and secret in Admin › Settings › Auth.");
          } catch (e) { setMsg(errMsg(e, "Could not reach the server to check Google sign-in.")); }
          finally { setBusy(false); }
        }}>
        <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full border border-line text-[12px] font-extrabold text-primary">G</span>
        {busy ? "Checking…" : "Continue with Google"}
      </button>
      {msg && <InfoNote>{msg}</InfoNote>}
    </div>
  );
}

export function PasswordField({ label = "Password *", value, onChange, autoComplete = "current-password", hint, required = true }: {
  label?: string; value: string; onChange: (v: string) => void; autoComplete?: string; hint?: string; required?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label}>
      <span className="relative block">
        <input className="input pr-16" type={show ? "text" : "password"} required={required} autoComplete={autoComplete}
          placeholder="••••••••" value={value} onChange={e => onChange(e.target.value)} />
        <button type="button" onClick={() => setShow(!show)}
          className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-xs font-bold text-muted hover:text-primary">
          {show ? "Hide" : "Show"}
        </button>
      </span>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </Field>
  );
}
