"use client";
/** Part 7 register (§5.10): OTP signup or the form — full name, email-or-phone,
 *  password, optional address. The contract's register endpoint takes no
 *  address, so an address typed here is saved straight after signup through
 *  POST /me/addresses (best effort; signup never fails because of it). */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard, GoogleButton, OtpForm, PasswordField, Tabs, nextPath, useAuthSuccess } from "@/components/account/auth";
import { ErrorNote, errMsg } from "@/components/checkout/shared";
import { Button, Field } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import type { AuthSession } from "@/lib/types";

export default function RegisterPage() {
  const [tab, setTab] = useState("form");
  const [f, setF] = useState({ full_name: "", identifier: "", password: "", confirm: "", address: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const done = useAuthSuccess();
  const { isLoggedIn, hydrated, setSession, toast } = useStore();
  const router = useRouter();
  const set = (k: keyof typeof f) => (v: string) => setF(x => ({ ...x, [k]: v }));

  useEffect(() => { if (hydrated && isLoggedIn) router.replace(nextPath()); }, [hydrated, isLoggedIn, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = f.identifier.trim();
    const isEmail = id.includes("@");
    if (!f.full_name.trim()) return setError("Please enter your full name.");
    if (isEmail ? !/^\S+@\S+\.\S+$/.test(id) : id.replace(/\D/g, "").length < 11)
      return setError("Enter a valid email address or an 11-digit mobile number.");
    if (f.password.length < 8) return setError("Use a password of at least 8 characters.");
    if (f.password !== f.confirm) return setError("The two passwords do not match.");
    setBusy(true); setError("");
    try {
      const s = await apiFetch<AuthSession>("/auth/register", {
        method: "POST",
        body: {
          full_name: f.full_name.trim(), password: f.password,
          email: isEmail ? id.toLowerCase() : null, phone: isEmail ? null : id,
        },
      });
      if (!s?.token) throw new Error("The server did not return a session. Please try signing in.");
      setSession(s); // so the address call below carries the token
      if (f.address.trim()) {
        try {
          await apiFetch("/me/addresses", {
            method: "POST", token: s.token,
            body: {
              full_name: f.full_name.trim(), phone: isEmail ? "" : id,
              email: isEmail ? id.toLowerCase() : null, address: f.address.trim(), is_default: true,
            },
          });
        } catch { toast("Account created — add your address under Account › Addresses.", "info"); }
      }
      done(s, "Welcome to Natural Bazar");
    } catch (err) { setError(errMsg(err, "Could not create the account.")); }
    finally { setBusy(false); }
  }

  return (
    <AuthCard title="Create Account" subtitle="A minute now, one-tap checkout later.">
      <Tabs value={tab} onChange={setTab}
        tabs={[{ id: "form", label: "Sign Up Form" }, { id: "otp", label: "Mobile OTP" }]} />
      {tab === "otp" ? <OtpForm withName /> : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <ErrorNote>{error}</ErrorNote>}
          <Field label="Full Name *">
            <input className="input" required autoComplete="name" placeholder="Your full name"
              value={f.full_name} onChange={e => set("full_name")(e.target.value)} />
          </Field>
          <Field label="Email or Phone Number *">
            <input className="input" required autoComplete="username" placeholder="you@example.com or 01XXXXXXXXX"
              value={f.identifier} onChange={e => set("identifier")(e.target.value)} />
          </Field>
          <PasswordField value={f.password} onChange={set("password")} autoComplete="new-password"
            hint="At least 8 characters." />
          <PasswordField label="Confirm Password *" value={f.confirm} onChange={set("confirm")} autoComplete="new-password" />
          <Field label="Address (optional)">
            <textarea className="input min-h-[64px] resize-y" autoComplete="street-address"
              placeholder="House, road, area, district — you can refine it later"
              value={f.address} onChange={e => set("address")(e.target.value)} />
          </Field>
          <Button type="submit" disabled={busy} className="h-11 w-full !text-[15px]">
            {busy ? "Creating your account…" : "Create Account"}
          </Button>
          <p className="text-center text-[11.5px] text-muted">
            By creating an account you agree to our{" "}
            <Link href="/page/terms-conditions" className="font-semibold text-primary hover:underline">Terms</Link> and{" "}
            <Link href="/page/privacy-policy" className="font-semibold text-primary hover:underline">Privacy Policy</Link>.
          </p>
        </form>
      )}
      <div className="mt-5"><GoogleButton /></div>
      <p className="mt-5 border-t border-line pt-4 text-center text-[13px] text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-bold text-primary hover:underline">Sign in</Link>
      </p>
    </AuthCard>
  );
}
