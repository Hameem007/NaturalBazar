"use client";
/** Contact / support form. Signed in -> a real support ticket
 *  (POST /me/tickets, visible in Admin -> Support Tickets). Signed out ->
 *  we do not pretend: the message opens in the customer's mail app, with
 *  call/WhatsApp alongside. */
import { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/context/StoreContext";
import { Button, Field } from "@/components/ui";

export function ContactForm() {
  const { token, customer, toast } = useStore();
  const [subject, setSubject] = useState("");
  const [orderNumber, setOrderNumber] = useState("");
  const [body, setBody] = useState("");
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (!token) {
      const text = `${body}\n\n${orderNumber ? `Order: ${orderNumber}\n` : ""}${contact ? `Reach me at: ${contact}` : ""}`;
      window.location.href = `mailto:hello@naturalbazar.demo?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      return;
    }
    setBusy(true);
    try {
      const t = await apiFetch<{ ticket_number?: string; id?: number }>("/me/tickets", {
        method: "POST", body: { subject: subject.trim(), body: body.trim(), order_number: orderNumber.trim() || undefined },
      });
      setSent(t.ticket_number ?? (t.id ? `#${t.id}` : "your ticket"));
      toast("Message sent — we will come back to you");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not send that. Please call us instead."); }
    finally { setBusy(false); }
  }

  if (sent) return (
    <div className="mt-8 rounded-card-lg bg-cream p-6">
      <h2 className="text-[17px] font-extrabold text-ink">Thank you — message received</h2>
      <p className="mt-1.5 text-body">Your support ticket is <strong className="text-ink">{sent}</strong>. We usually reply within one working day; for anything urgent about a parcel on its way, call +8801700000000.</p>
      <Link href="/account/tickets" className="mt-3 inline-block font-bold text-primary hover:underline">See my tickets →</Link>
    </div>
  );

  return (
    <form onSubmit={submit} className="card mt-8 p-5 md:p-6">
      <h2 className="text-[17px] font-extrabold text-ink">Send us a message</h2>
      <p className="mt-1 text-[13px] text-muted">
        {token ? `Signed in as ${customer?.full_name} — this becomes a support ticket in your account.`
          : "You are not signed in, so this opens in your mail app addressed to us. Signing in instead keeps the conversation in your account."}
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Subject"><input className="input" required value={subject} onChange={e => setSubject(e.target.value)} placeholder="My mustard oil bottle leaked" /></Field>
        <Field label="Order number (if any)"><input className="input" value={orderNumber} onChange={e => setOrderNumber(e.target.value)} placeholder="NB-…" /></Field>
        {!token && <Field label="Your phone or email" className="sm:col-span-2">
          <input className="input" value={contact} onChange={e => setContact(e.target.value)} placeholder="01XXXXXXXXX" /></Field>}
        <Field label="Message" className="sm:col-span-2">
          <textarea className="input min-h-[120px]" required value={body} onChange={e => setBody(e.target.value)} /></Field>
      </div>
      {error && <p className="mt-4 rounded-md bg-danger/10 px-4 py-3 font-medium text-danger" role="alert">{error}</p>}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={busy} className="px-6 py-3">{busy ? "Sending…" : token ? "Send message" : "Open in my mail app"}</Button>
        {!token && <Link href="/login" className="text-[13px] font-bold text-primary hover:underline">Sign in instead</Link>}
        <a href="tel:+8801700000000" className="text-[13px] font-semibold text-body hover:text-primary">or call +8801700000000</a>
      </div>
    </form>
  );
}
