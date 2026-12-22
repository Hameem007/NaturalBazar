"use client";
/** Part 7 support tickets — the dashboard's "Opened Tickets" card (§5.11),
 *  given a real surface: list + create, optionally tied to an order
 *  (/account/tickets?order=NB-…). */
import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorNote, Panel, StatusBadge, asList, errMsg } from "@/components/checkout/shared";
import { Button, EmptyState, Field, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/format";

interface Ticket {
  id?: number; ticket_number?: string; subject: string; body?: string | null;
  status?: string; order_id?: number | null; order_number?: string | null; created_at?: string | null;
  admin_reply?: string | null; replied_at?: string | null;
}
const TOPICS = ["Delivery problem", "Damaged or wrong item", "Payment / bKash advance",
  "Return or refund", "Product question", "Something else"];

export default function TicketsPage() {
  const { toast } = useStore();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [f, setF] = useState({ subject: "", body: "", order_number: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const prefilled = useRef(false);

  const load = useCallback(async () => {
    try { setTickets(asList<Ticket>(await apiFetch("/me/tickets"), "tickets")); }
    catch (e) { setTickets([]); setError(errMsg(e, "Could not load your tickets.")); }
  }, []);
  useEffect(() => {
    load();
    if (!prefilled.current) {
      prefilled.current = true;
      const o = new URLSearchParams(window.location.search).get("order");
      if (o) setF(x => ({ ...x, order_number: o }));
    }
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.subject.trim()) return setError("Give the ticket a subject.");
    if (f.body.trim().length < 10) return setError("Tell us a little more — at least a sentence helps us fix it faster.");
    setBusy(true); setError("");
    try {
      const t = await apiFetch<Ticket>("/me/tickets", { method: "POST", body: {
        subject: f.subject.trim(), body: f.body.trim(),
        order_number: f.order_number.trim() || null,
      } });
      toast(`Ticket ${t?.ticket_number ?? ""} opened. We will call or reply shortly.`.replace("  ", " "));
      setF({ subject: "", body: "", order_number: "" });
      await load();
    } catch (err) { setError(errMsg(err, "Could not open the ticket.")); }
    finally { setBusy(false); }
  }

  const open = (tickets ?? []).filter(t => ["open", "in_progress"].includes(t.status ?? "open")).length;
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">Support Tickets</h1>
        <p className="mt-1 text-muted">{tickets ? `${open} open · ${tickets.length} in total.` : "Loading…"}</p>
      </header>
      {error && <ErrorNote>{error}</ErrorNote>}

      <Panel title="Open a Ticket">
        <form onSubmit={submit} noValidate className="space-y-4">
          <div className="flex flex-wrap gap-2" aria-label="Common topics">
            {TOPICS.map(t => (
              <button key={t} type="button" onClick={() => setF(x => ({ ...x, subject: t }))}
                aria-pressed={f.subject === t}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition ${
                  f.subject === t ? "border-primary bg-cream text-primary" : "border-line text-body hover:border-primary hover:text-primary"}`}>
                {t}
              </button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-[1.4fr_1fr]">
            <Field label="Subject *">
              <input className="input" placeholder="What went wrong?" value={f.subject}
                onChange={e => setF(x => ({ ...x, subject: e.target.value }))} />
            </Field>
            <Field label="Order Number (optional)">
              <input className="input uppercase" placeholder="NB-…" value={f.order_number}
                onChange={e => setF(x => ({ ...x, order_number: e.target.value }))} />
            </Field>
          </div>
          <Field label="Details *">
            <textarea className="input min-h-[96px] resize-y"
              placeholder="What happened, and what would make it right?"
              value={f.body} onChange={e => setF(x => ({ ...x, body: e.target.value }))} />
          </Field>
          <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Open ticket"}</Button>
        </form>
      </Panel>

      <Panel title="Your Tickets">
        {tickets === null ? <Skeleton className="h-36" />
          : tickets.length === 0 ? (
            <EmptyState title="No tickets yet" message="Good — that usually means everything arrived as it should." />
          ) : (
            <ul className="divide-y divide-line">
              {tickets.map((t, i) => (
                <li key={t.ticket_number ?? t.id ?? i} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <p className="font-bold text-ink">{t.subject}</p>
                    <StatusBadge status={t.status ?? "open"} />
                    <span className="ml-auto text-xs text-muted">
                      {[t.ticket_number, prettyDate(t.created_at)].filter(Boolean).join(" · ")}
                    </span>
                  </div>
                  {t.order_number && <p className="mt-1 text-xs text-muted">Order {t.order_number}</p>}
                  {t.body && <p className="mt-1.5 whitespace-pre-wrap text-sm text-body">{t.body}</p>}
                  {t.admin_reply && (
                    <div className="mt-2.5 rounded-lg border-l-4 border-primary bg-cream px-3.5 py-2.5">
                      <p className="text-xs font-bold text-primary">
                        Natural Bazar replied{t.replied_at ? ` · ${prettyDate(t.replied_at)}` : ""}
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-body">{t.admin_reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
      </Panel>
    </div>
  );
}
