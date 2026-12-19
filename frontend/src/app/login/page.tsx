"use client";
/** Part 7 login (§5.10): mobile OTP, email/phone + password, Google.
 *  There is no password-reset endpoint in the contract, so "forgot" routes
 *  people to OTP sign-in (which needs no password) instead of faking an email. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthCard, GoogleButton, OtpForm, PasswordField, Tabs, nextPath, useAuthSuccess } from "@/components/account/auth";
import { ErrorNote, InfoNote, errMsg } from "@/components/checkout/shared";
import { Button, Field } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import type { AuthSession } from "@/lib/types";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const [tab, setTab] = useState("otp");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const done = useAuthSuccess();
  const { isLoggedIn, hydrated } = useStore();
  const router = useRouter();

  useEffect(() => { if (hydrated && isLoggedIn) router.replace(nextPath()); }, [hydrated, isLoggedIn, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!identifier.trim() || !password) { setError("Enter your email or phone number and your password."); return; }
    setBusy(true); setError("");
    try {
      done(await apiFetch<AuthSession>("/auth/login", {
        method: "POST", body: { identifier: identifier.trim(), password },
      }));
    } catch (err) { setError(errMsg(err, "Sign-in failed.")); }
    finally { setBusy(false); }
  }

  return (
    <AuthCard title="Sign In" subtitle="Orders, wishlist and faster checkout — one account.">
      <Tabs value={tab} onChange={setTab}
        tabs={[{ id: "otp", label: "Mobile OTP" }, { id: "password", label: "Email / Password" }]} />
      {tab === "otp" ? <OtpForm /> : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <ErrorNote>{error}</ErrorNote>}
          <Field label="Email or Phone Number *">
            <input className="input" required autoComplete="username" placeholder="you@example.com or 01XXXXXXXXX"
              value={identifier} onChange={e => setIdentifier(e.target.value)} />
          </Field>
          <PasswordField value={password} onChange={setPassword} />
          <div className="text-right">
            <button type="button" onClick={() => setForgot(!forgot)}
              className="cursor-pointer text-[13px] font-semibold text-primary hover:underline">Forgot password?</button>
          </div>
          {forgot && (
            <InfoNote>
              No reset email needed — sign in with the <b>Mobile OTP</b> tab above using the number on your
              account, then set a new password under Account › Profile.
            </InfoNote>
          )}
          <Button type="submit" disabled={busy} className="h-11 w-full !text-[15px]">
            {busy ? "Signing in…" : "Sign In"}
          </Button>
        </form>
      )}
      <div className="mt-5"><GoogleButton /></div>
      <p className="mt-5 border-t border-line pt-4 text-center text-[13px] text-muted">
        New to Natural Bazar?{" "}
        <Link href="/register" className="font-bold text-primary hover:underline">Create an account</Link>
      </p>
    </AuthCard>
  );
}
