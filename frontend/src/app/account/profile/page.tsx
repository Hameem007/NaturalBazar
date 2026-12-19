"use client";
/** Part 7 profile + password change + logout. PATCH /me; the backend checks
 *  the current password when the account has one (OTP-only accounts can set
 *  their first password here). */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { PasswordField } from "@/components/account/auth";
import { ErrorNote, InfoNote, Panel, PhoneField, errMsg, localPhone, validBdPhone } from "@/components/checkout/shared";
import { Button, Field, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import type { Customer } from "@/lib/types";

export default function ProfilePage() {
  const { customer, token, setSession, logout, toast } = useStore();
  const router = useRouter();
  const [f, setF] = useState({ full_name: "", email: "", phone: "" });
  const [ready, setReady] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState("");
  const [pwError, setPwError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    const fill = (c?: Customer | null) => {
      if (c) setF({ full_name: c.full_name ?? "", email: c.email ?? "", phone: localPhone(c.phone) });
      setReady(true);
    };
    apiFetch<{ customer?: Customer } & Customer>("/me")
      .then(d => fill(d.customer ?? d))
      .catch(() => fill(customer)); // stored session still lets the form render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const apply = (d: { customer?: Customer } & Customer) => {
    const c = d?.customer ?? d;
    if (c?.id && token) setSession({ token, customer: { ...(customer as Customer), ...c } });
  };

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!f.full_name.trim()) return setError("Your name cannot be empty.");
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email.trim())) return setError("That email address does not look right.");
    if (f.phone && !validBdPhone(f.phone)) return setError("Enter an 11-digit mobile number starting with 01.");
    if (!f.email.trim() && !f.phone) return setError("Keep at least an email or a phone number on the account.");
    setBusy("profile"); setError("");
    try {
      apply(await apiFetch("/me", { method: "PATCH", body: {
        full_name: f.full_name.trim(),
        ...(f.email.trim() ? { email: f.email.trim().toLowerCase() } : {}),
        ...(f.phone ? { phone: `+88${f.phone}` } : {}),
      } }));
      toast("Profile saved.");
    } catch (err) { setError(errMsg(err, "Could not save your profile.")); }
    finally { setBusy(""); }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.next.length < 8) return setPwError("Use a password of at least 8 characters.");
    if (pw.next !== pw.confirm) return setPwError("The two new passwords do not match.");
    setBusy("password"); setPwError("");
    try {
      apply(await apiFetch("/me", { method: "PATCH", body: {
        password: pw.next, ...(pw.current ? { current_password: pw.current } : {}),
      } }));
      setPw({ current: "", next: "", confirm: "" });
      toast("Password updated.");
    } catch (err) { setPwError(errMsg(err, "Could not change the password.")); }
    finally { setBusy(""); }
  }

  if (!ready) return <Skeleton className="h-96" />;
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">Profile &amp; Password</h1>
        <p className="mt-1 text-muted">How we reach you about an order.</p>
      </header>

      <Panel title="Your Details">
        <form onSubmit={saveProfile} noValidate className="space-y-4">
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full Name *">
              <input className="input" autoComplete="name" value={f.full_name}
                onChange={e => setF(x => ({ ...x, full_name: e.target.value }))} />
            </Field>
            <Field label="Phone Number">
              <PhoneField value={f.phone} onChange={v => setF(x => ({ ...x, phone: v }))} />
            </Field>
            <Field label="Email" className="sm:col-span-2">
              <input className="input" type="email" autoComplete="email" value={f.email}
                onChange={e => setF(x => ({ ...x, email: e.target.value }))} />
            </Field>
          </div>
          <Button type="submit" disabled={busy === "profile"}>{busy === "profile" ? "Saving…" : "Save profile"}</Button>
        </form>
      </Panel>

      <Panel title="Password">
        <form onSubmit={savePassword} noValidate className="space-y-4">
          {pwError && <ErrorNote>{pwError}</ErrorNote>}
          <InfoNote>Signed up with a mobile code and never set a password? Leave “Current password” empty and set one now.</InfoNote>
          <div className="grid gap-4 sm:grid-cols-3">
            <PasswordField label="Current Password" required={false} value={pw.current}
              onChange={v => setPw(x => ({ ...x, current: v }))} />
            <PasswordField label="New Password *" value={pw.next} autoComplete="new-password"
              onChange={v => setPw(x => ({ ...x, next: v }))} hint="At least 8 characters." />
            <PasswordField label="Confirm New Password *" value={pw.confirm} autoComplete="new-password"
              onChange={v => setPw(x => ({ ...x, confirm: v }))} />
          </div>
          <Button type="submit" variant="green" disabled={busy === "password"}>
            {busy === "password" ? "Updating…" : "Update password"}
          </Button>
        </form>
      </Panel>

      <Panel title="Session">
        <p className="mb-3 text-[13px] text-muted">
          Signed in as <b className="text-ink">{customer?.email || customer?.phone || customer?.full_name}</b>
          {customer?.role === "admin" ? " (admin)" : ""}. Signing out keeps your cart on this device.
        </p>
        <Button type="button" variant="danger"
          onClick={() => { logout(); toast("Signed out.", "info"); router.push("/"); }}>Logout</Button>
      </Panel>
    </div>
  );
}
