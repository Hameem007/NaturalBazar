"use client";
/** Dashboard, orders (status + advance tracking), customers, review
 *  moderation and support tickets. Shapes per backend serializers, read
 *  defensively (array or {items}, optional nested payment/shipping). */
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { prettyDate, taka } from "@/lib/format";
import { useStore } from "@/context/StoreContext";
import { Button, EmptyState } from "@/components/ui";
import { ORDER_STATUSES, REVIEW_STATUSES, TICKET_STATUSES } from "./config";
import { AdminError, FilterPills, LoadingRows, PageHead, StatusPill, asList, labelize, rowCls, tableWrap, tdCls, thCls, useAdminData, type Row } from "./shared";

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/* ---------------- Dashboard ---------------- */
export function Dashboard() {
  const { data, error, status, loading, reload } = useAdminData<Row>("/admin/stats");
  if (error) return (<div><PageHead title="Dashboard" blurb="The whole store at a glance." /><AdminError error={error} status={status} onRetry={reload} /></div>);
  if (loading || !data) return (<div><PageHead title="Dashboard" /><LoadingRows n={6} /></div>);

  const cards: { label: string; value: string; href: string; hint?: string; hot?: boolean }[] = [
    { label: "Revenue (non-cancelled)", value: taka(num(data.revenue)), href: "/admin/orders" },
    { label: "Orders", value: String(num(data.orders)), href: "/admin/orders", hint: `${num(data.orders_by_status?.pending)} pending`, hot: num(data.orders_by_status?.pending) > 0 },
    { label: "Products", value: String(num(data.products)), href: "/admin/products", hint: `${num(data.low_stock)} low / out of stock`, hot: num(data.low_stock) > 0 },
    { label: "Customers", value: String(num(data.customers)), href: "/admin/customers" },
    { label: "Combos", value: String(num(data.combos)), href: "/admin/combos" },
    { label: "Categories · Brands", value: `${num(data.categories)} · ${num(data.brands)}`, href: "/admin/categories" },
    { label: "Reviews", value: String(num(data.reviews)), href: "/admin/reviews", hint: `${num(data.pending_reviews)} waiting`, hot: num(data.pending_reviews) > 0 },
    { label: "Open tickets", value: String(num(data.open_tickets)), href: "/admin/tickets", hot: num(data.open_tickets) > 0 },
  ];
  const byStatus: Row = data.orders_by_status ?? {};
  const max = Math.max(1, ...ORDER_STATUSES.map(s => num(byStatus[s])));
  const recent = asList({ items: data.recent_orders ?? [] });

  return (
    <div>
      <PageHead title="Dashboard" blurb="Orders, stock and anything waiting on you. Integration keys (OTP, bKash, online gateway) live in Settings."
        action={<Link href="/admin/settings" className="inline-flex items-center rounded-[7px] bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-2">Settings &amp; integrations</Link>} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(c => (
          <Link key={c.label} href={c.href} className="card block p-4 transition hover:border-primary">
            <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-muted">{c.label}</p>
            <p className="mt-1 text-[24px] font-extrabold leading-none text-ink">{c.value}</p>
            {c.hint && <p className={`mt-1.5 text-[12.5px] font-semibold ${c.hot ? "text-primary-hover" : "text-muted"}`}>{c.hint}</p>}
          </Link>
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[320px_1fr]">
        <section className="card p-5">
          <h2 className="mb-3 font-extrabold text-ink">Orders by status</h2>
          <div className="space-y-2.5">
            {ORDER_STATUSES.map(s => (
              <div key={s} className="flex items-center gap-3 text-[13px]">
                <span className="w-[86px] shrink-0 capitalize text-body">{s}</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-input">
                  <span className={`block h-full rounded-full ${s === "cancelled" || s === "returned" ? "bg-danger" : s === "delivered" ? "bg-success" : "bg-primary"}`}
                    style={{ width: `${(num(byStatus[s]) / max) * 100}%` }} />
                </span>
                <span className="w-8 text-right font-bold text-ink">{num(byStatus[s])}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 border-t border-line pt-3 text-[12.5px] leading-relaxed text-muted">
            New store? Work top to bottom: real phone &amp; bKash number in <Link className="font-semibold text-primary hover:underline" href="/admin/settings">Settings</Link>,
            prices and stock in <Link className="font-semibold text-primary hover:underline" href="/admin/products">Products</Link>,
            then the <Link className="font-semibold text-primary hover:underline" href="/admin/home-sections">homepage rails</Link>.
          </p>
        </section>
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="font-extrabold text-ink">Recent orders</h2>
            <Link href="/admin/orders" className="text-[12.5px] font-bold text-primary hover:underline">ALL ORDERS →</Link>
          </div>
          {recent.length === 0 ? <EmptyState title="No orders yet" message="Place a test order from the storefront — cash on delivery needs no setup at all." action={{ label: "Open the store", href: "/" }} /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[520px] border-collapse">
              <thead className="bg-band"><tr>{["Order", "Customer", "Total", "Payment", "Status"].map(h => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
              <tbody>{recent.map(o => (
                <tr key={o.id ?? o.order_number} className={rowCls}>
                  <td className={`${tdCls} font-bold text-ink`}>{o.order_number ?? `#${o.id}`}<span className="block text-[12px] font-normal text-muted">{prettyDate(o.placed_at ?? o.created_at)}</span></td>
                  <td className={tdCls}>{o.shipping?.full_name ?? "—"}<span className="block text-[12px] text-muted">{o.shipping?.phone ?? ""}</span></td>
                  <td className={`${tdCls} font-semibold text-ink`}>{taka(num(o.total))}</td>
                  <td className={tdCls}>{o.payment?.method ?? "—"}{o.payment?.advance_plan ? ` · ${o.payment.advance_plan}%` : ""}</td>
                  <td className={tdCls}><StatusPill value={o.status} /></td>
                </tr>))}
              </tbody></table></div>
          )}
        </section>
      </div>
    </div>
  );
}

/* ---------------- Orders ---------------- */
export function Orders() {
  const { toast } = useStore();
  const { data, error, status, loading, reload } = useAdminData("/admin/orders");
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<number | string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<Record<string, string>>({});
  const rows = useMemo(() => asList(data), [data]);
  const shown = rows.filter(o => (!filter || o.status === filter) &&
    (!query.trim() || `${o.order_number} ${o.shipping?.full_name} ${o.shipping?.phone} ${o.shipping?.district}`.toLowerCase().includes(query.trim().toLowerCase())));

  async function patch(o: Row, body: Row, msg: string) {
    setBusy(true);
    try { await apiFetch(`/admin/orders/${o.id}`, { method: "PATCH", body }); toast(msg); await reload(); }
    catch (e) { toast(e instanceof Error ? e.message : "Update failed.", "error"); }
    finally { setBusy(false); }
  }
  if (error) return (<div><PageHead title="Orders" /><AdminError error={error} status={status} onRetry={reload} /></div>);

  return (
    <div>
      <PageHead title="Orders" blurb="Move an order along, check the bKash TrxID, and record how much advance actually arrived — the courier collects whatever remains." />
      {loading ? <LoadingRows /> : (<>
        <FilterPills value={filter} options={ORDER_STATUSES} onChange={setFilter} />
        <input className="input mb-3 max-w-[340px]" placeholder="Search order no., name, phone, district…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search orders" />
        {shown.length === 0 ? <div className="card"><EmptyState title="No orders here" message={rows.length ? "Nothing matches this filter." : "Orders placed in the storefront appear here instantly."} /></div> : (
          <div className={tableWrap}><table className="w-full min-w-[700px] border-collapse">
            <thead className="bg-band"><tr>{["Order", "Customer", "Items", "Total", "Paid / due", "Payment", "Status", ""].map((h, i) => <th key={i} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>
              {shown.map(o => {
                const p: Row = o.payment ?? {}; const key = o.id ?? o.order_number; const isOpen = open === key;
                return (
                  <Fragment key={key}>
                    <tr className={rowCls}>
                      <td className={`${tdCls} font-bold text-ink`}>{o.order_number ?? `#${o.id}`}<span className="block text-[12px] font-normal text-muted">{prettyDate(o.placed_at ?? o.created_at)}</span></td>
                      <td className={tdCls}>{o.shipping?.full_name ?? "—"}<span className="block text-[12px] text-muted">{o.shipping?.phone} · {o.shipping?.district}</span></td>
                      <td className={tdCls}>{(o.items ?? []).reduce((n: number, i: Row) => n + num(i.quantity), 0)}</td>
                      <td className={`${tdCls} font-bold text-ink`}>{taka(num(o.total))}</td>
                      <td className={tdCls}>{taka(num(p.amount_paid))}<span className="block text-[12px] text-muted">due {taka(p.amount_remaining !== undefined ? num(p.amount_remaining) : num(o.total) - num(p.amount_paid))}</span></td>
                      <td className={tdCls}><span className="capitalize">{p.method ?? "—"}</span>{p.advance_plan ? ` · ${p.advance_plan}% advance` : ""}
                        {p.trxid && <span className="block font-mono text-[12px] text-muted">TrxID {p.trxid}</span>}</td>
                      <td className={tdCls}>
                        <select aria-label={`Status of ${o.order_number}`} className="rounded-md border border-line bg-white px-2 py-1.5 text-[12.5px] font-semibold capitalize text-ink"
                          value={o.status} disabled={busy}
                          onChange={e => patch(o, { status: e.target.value }, `${o.order_number} → ${e.target.value}`)}>
                          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className={`${tdCls} text-right`}><button type="button" className="cursor-pointer font-bold text-primary hover:underline" onClick={() => setOpen(isOpen ? null : key)}>{isOpen ? "Close" : "Details"}</button></td>
                    </tr>
                    {isOpen && (
                      <tr className="border-t border-line bg-cream/50"><td colSpan={8} className="px-5 py-4">
                        <div className="grid gap-5 text-[13px] md:grid-cols-3">
                          <div>
                            <h3 className="micro-label mb-2">Items</h3>
                            <ul className="space-y-1.5">{(o.items ?? []).map((i: Row, n: number) => (
                              <li key={n} className="flex justify-between gap-3"><span>{i.title} <span className="text-muted">× {i.quantity}{i.sku ? ` · ${i.sku}` : ""}</span></span><strong className="text-ink">{taka(num(i.line_total ?? num(i.unit_price ?? i.price) * num(i.quantity)))}</strong></li>
                            ))}</ul>
                            <dl className="mt-3 space-y-1 border-t border-line pt-2">
                              {[["Subtotal", o.subtotal], ["Discount", -num(o.discount ?? o.discount_total)], ["Delivery", o.delivery_charge], ["Total", o.total]].map(([k, v]) => (
                                <div key={String(k)} className="flex justify-between"><dt className="text-muted">{k}</dt><dd className="font-semibold text-ink">{taka(num(v))}</dd></div>
                              ))}
                            </dl>
                          </div>
                          <div>
                            <h3 className="micro-label mb-2">Deliver to</h3>
                            <p className="leading-relaxed"><strong className="text-ink">{o.shipping?.full_name}</strong><br />{o.shipping?.phone}{o.shipping?.email ? <><br />{o.shipping.email}</> : null}
                              <br />{o.shipping?.address}<br />{[o.shipping?.thana, o.shipping?.district].filter(Boolean).join(", ")}</p>
                            {o.notes && <p className="mt-2 rounded-md bg-white px-3 py-2 text-muted">Note: {o.notes}</p>}
                            <button type="button" onClick={() => window.print()} className="mt-3 cursor-pointer font-semibold text-primary hover:underline">Print this page / invoice</button>
                          </div>
                          <div>
                            <h3 className="micro-label mb-2">Payment</h3>
                            <p className="capitalize">{p.method ?? "—"}{p.advance_plan ? ` · ${p.advance_plan}% advance` : ""} · <StatusPill value={p.status ?? "unpaid"} /></p>
                            {p.trxid && <p className="mt-1.5 font-mono text-[12.5px]">TrxID {p.trxid}{p.payer_phone ? ` from ${p.payer_phone}` : ""}</p>}
                            {p.gateway && <p className="mt-1 text-muted">Gateway: {p.gateway}</p>}
                            <label className="mt-3 block">
                              <span className="mb-1.5 block text-[13px] font-semibold text-ink">Amount actually paid (৳)</span>
                              <span className="flex gap-2">
                                <input className="input" type="number" step="any" value={paid[String(key)] ?? String(num(p.amount_paid))}
                                  onChange={e => setPaid(x => ({ ...x, [String(key)]: e.target.value }))} />
                                <Button disabled={busy} onClick={() => {
                                  const n = Number(paid[String(key)] ?? p.amount_paid);
                                  if (!Number.isFinite(n) || n < 0) { toast("Enter a valid amount.", "error"); return; }
                                  void patch(o, { amount_paid: n, payment_status: n >= num(o.total) ? "paid" : n > 0 ? "partial" : "unpaid" }, `Payment recorded for ${o.order_number}`);
                                }}>Save</Button>
                              </span>
                            </label>
                            <p className="mt-2 text-[12px] text-muted">Verify a bKash TrxID in the bKash app before confirming. Cancel/return by setting the order status above.</p>
                          </div>
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody></table></div>
        )}
      </>)}
    </div>
  );
}

/* ---------------- Customers / Reviews / Tickets ---------------- */
export function Customers() {
  const { data, error, status, loading, reload } = useAdminData("/admin/customers");
  const [query, setQuery] = useState("");
  const rows = asList(data).filter(c => !query.trim() || `${c.full_name} ${c.email} ${c.phone}`.toLowerCase().includes(query.trim().toLowerCase()));
  if (error) return (<div><PageHead title="Customers" /><AdminError error={error} status={status} onRetry={reload} /></div>);
  return (
    <div>
      <PageHead title="Customers" blurb="Everyone with an account. Passwords are hashed in the backend and are never shown anywhere, including here." />
      {loading ? <LoadingRows /> : (<>
        <input className="input mb-3 max-w-[320px]" placeholder="Search name, email, phone…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search customers" />
        {rows.length === 0 ? <div className="card"><EmptyState title="No customers match" /></div> : (
          <div className={tableWrap}><table className="w-full min-w-[640px] border-collapse">
            <thead className="bg-band"><tr>{["Name", "Email", "Phone", "Role", "Orders", "Joined"].map(h => <th key={h} className={thCls}>{h}</th>)}</tr></thead>
            <tbody>{rows.map(c => (
              <tr key={c.id} className={rowCls}>
                <td className={`${tdCls} font-semibold text-ink`}>{c.full_name}{c.is_active === false && <span className="ml-2 text-[11px] font-bold text-danger">INACTIVE</span>}</td>
                <td className={tdCls}>{c.email ?? "—"}</td><td className={tdCls}>{c.phone ?? "—"}</td>
                <td className={tdCls}><StatusPill value={c.role} /></td>
                <td className={`${tdCls} font-semibold text-ink`}>{num(c.orders ?? c.order_count)}</td>
                <td className={tdCls}>{prettyDate(c.created_at) || "—"}</td>
              </tr>))}
            </tbody></table></div>
        )}
      </>)}
    </div>
  );
}

function Moderation({ kind }: { kind: "reviews" | "tickets" }) {
  const { toast } = useStore();
  const { data, error, status, loading, reload } = useAdminData(`/admin/${kind}`);
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const isReview = kind === "reviews";
  const rows = asList(data).filter(r => !filter || r.status === filter);
  async function patch(r: Row, s: string) {
    setBusy(true);
    try { await apiFetch(`/admin/${kind}/${r.id}`, { method: "PATCH", body: { status: s } }); toast(`${isReview ? "Review" : "Ticket"} ${s.replace(/_/g, " ")}`); await reload(); }
    catch (e) { toast(e instanceof Error ? e.message : "Update failed.", "error"); }
    finally { setBusy(false); }
  }
  const title = isReview ? "Reviews" : "Support Tickets";
  if (error) return (<div><PageHead title={title} /><AdminError error={error} status={status} onRetry={reload} /></div>);
  return (
    <div>
      <PageHead title={title} blurb={isReview
        ? "Approve or reject product reviews. Ratings on the product page recalculate immediately. (Demo stores auto-approve — turn that off in Settings → Store before launch.)"
        : "Messages customers send from their account. Move each one along as you deal with it."} />
      {loading ? <LoadingRows /> : (<>
        <FilterPills value={filter} options={isReview ? REVIEW_STATUSES : TICKET_STATUSES} onChange={setFilter} />
        {rows.length === 0 ? <div className="card"><EmptyState title={`No ${kind} here`} message="Nothing waiting — good." /></div> : (
          <div className="space-y-3">
            {rows.map(r => (
              <article key={r.id} className="card p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-bold text-ink">
                      {isReview ? <>{r.product_title ?? r.product_slug ?? "Product"} <span className="text-primary">{"★".repeat(Math.max(0, Math.min(5, num(r.rating))))}<span className="text-line">{"★".repeat(5 - Math.max(0, Math.min(5, num(r.rating))))}</span></span></>
                        : <>{r.subject ?? "Support request"} <span className="font-mono text-[12px] font-normal text-muted">{r.ticket_number ?? `#${r.id}`}</span></>}
                    </h3>
                    <p className="mt-0.5 text-[12.5px] text-muted">
                      {r.name ?? r.customer_name ?? "Customer"} · {prettyDate(r.created_at)}
                      {isReview && r.is_recommended !== undefined && r.is_recommended !== null ? ` · ${r.is_recommended ? "recommends it" : "does not recommend"}` : ""}
                      {!isReview && (r.order_number || r.order_id) ? ` · order ${r.order_number ?? `#${r.order_id}`}` : ""}
                    </p>
                  </div>
                  <StatusPill value={r.status} />
                </div>
                <p className="mt-2.5 max-w-3xl leading-relaxed text-body">{r.body}</p>
                {!isReview && <TicketReply ticket={r} onSaved={reload} />}
                <div className="mt-3.5 flex flex-wrap gap-2 border-t border-line pt-3.5">
                  {isReview ? (<>
                    {r.status !== "approved" && <Button variant="green" disabled={busy} onClick={() => patch(r, "approved")}>Approve</Button>}
                    {r.status !== "rejected" && <Button variant="danger" disabled={busy} onClick={() => patch(r, "rejected")}>Reject</Button>}
                    {r.status !== "pending" && <Button variant="ghost" disabled={busy} onClick={() => patch(r, "pending")}>Back to pending</Button>}
                    {r.product_slug && <Link href={`/products/${r.product_slug}`} className="self-center text-[13px] font-semibold text-primary hover:underline">View product</Link>}
                  </>) : TICKET_STATUSES.map(s => (
                    <Button key={s} variant={r.status === s ? "green" : "ghost"} disabled={busy || r.status === s} onClick={() => patch(r, s)}>{labelize(s)}</Button>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </>)}
    </div>
  );
}
/** Staff reply shown to the customer on their Support Tickets page. */
function TicketReply({ ticket, onSaved }: { ticket: Row; onSaved: () => Promise<void> | void }) {
  const { toast } = useStore();
  const [text, setText] = useState<string>(ticket.admin_reply ?? "");
  const [saving, setSaving] = useState(false);
  const changed = text.trim() !== (ticket.admin_reply ?? "").trim();
  async function save() {
    setSaving(true);
    try {
      await apiFetch(`/admin/tickets/${ticket.id}`, { method: "PATCH", body: { reply: text } });
      toast(text.trim() ? "Reply sent to the customer" : "Reply removed");
      await onSaved();
    } catch (e) { toast(e instanceof Error ? e.message : "Could not save the reply.", "error"); }
    finally { setSaving(false); }
  }
  return (
    <div className="mt-3 max-w-3xl">
      <label className="mb-1 block text-[12.5px] font-semibold text-ink" htmlFor={`reply-${ticket.id}`}>
        Reply to customer{ticket.replied_at ? <span className="font-normal text-muted"> · last sent {prettyDate(ticket.replied_at)}</span> : null}
      </label>
      <textarea id={`reply-${ticket.id}`} rows={3} value={text} onChange={e => setText(e.target.value)}
        placeholder="The customer sees this on their Support Tickets page."
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink outline-none focus:border-primary" />
      <div className="mt-2">
        <Button variant="primary" disabled={saving || !changed} onClick={save}>{saving ? "Saving…" : ticket.admin_reply ? "Update reply" : "Send reply"}</Button>
      </div>
    </div>
  );
}

export const Reviews = () => <Moderation kind="reviews" />;
export const Tickets = () => <Moderation kind="tickets" />;
