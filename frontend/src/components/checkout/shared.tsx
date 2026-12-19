"use client";
/** Shared Part 6/7 pieces: order shape (CONTRACT.md, optional-field defensive),
 *  searchable district/thana picker, BD phone field, status timeline, order table. */
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { bdt, prettyDate, taka } from "@/lib/format";
import { Icon } from "../icons";
import { PackArt } from "../PackArt";
import { Badge } from "../ui";

export interface OrderLine {
  type?: string; slug?: string; title: string; sku?: string | null;
  image_path?: string | null; unit_price?: number; price?: number;
  quantity: number; line_total?: number; category_slug?: string | null;
}
export interface OrderPayment {
  method?: string; advance_plan?: number | null; status?: string;
  amount_due?: number; amount_paid?: number; amount_remaining?: number;
  gateway?: string; trxid?: string | null; payer_phone?: string | null;
  merchant_number?: string | null; configured?: boolean;
  message?: string | null; instructions?: string | null; redirect_url?: string | null;
}
export interface Order {
  id?: number; order_number: string; status: string;
  subtotal?: number; discount?: number; discount_total?: number;
  delivery_charge?: number; total: number; notes?: string | null;
  placed_at?: string | null; created_at?: string | null; instructions?: string | null;
  shipping?: { full_name?: string; phone?: string; email?: string | null; address?: string; district?: string | null; thana?: string | null };
  items?: OrderLine[]; payment?: OrderPayment | null;
  timeline?: { status: string; label?: string; done?: boolean; current?: boolean }[];
}

/** Tolerate {items}|{orders}|{addresses}|{tickets}|[...] list envelopes. */
export const asList = <T,>(d: unknown, ...keys: string[]): T[] => {
  if (Array.isArray(d)) return d as T[];
  const o = (d ?? {}) as Record<string, unknown>;
  for (const k of ["items", ...keys, "results", "data"]) if (Array.isArray(o[k])) return o[k] as T[];
  return [];
};
export const errMsg = (e: unknown, fallback = "Something went wrong. Please try again.") =>
  e instanceof Error && e.message ? e.message : fallback;
export const statusLabel = (s?: string | null) =>
  (s ?? "pending").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
export const localPhone = (p?: string | null) => {
  const d = (p ?? "").replace(/\D/g, "");
  return d.startsWith("880") ? d.slice(2) : d.startsWith("88") ? d.slice(2) : d;
};

export function StatusBadge({ status }: { status?: string | null }) {
  const s = status ?? "pending";
  const tone = s === "delivered" ? "save" : ["cancelled", "canceled", "returned", "failed"].includes(s)
    ? "danger" : s === "pending" ? "combo" : "green";
  return <Badge tone={tone as "save" | "danger" | "combo" | "green"}>{statusLabel(s)}</Badge>;
}

/** White card with the orange-bar heading used across checkout/account. */
export function Panel({ title, children, className = "", action }: {
  title: string; children: React.ReactNode; className?: string; action?: React.ReactNode;
}) {
  return (
    <section className={`rounded-card-lg border border-line bg-white p-5 shadow-card md:p-6 ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <h2 className="text-[17px] font-bold text-ink">{title}
          <span className="mt-1.5 block h-[3px] w-10 rounded-full bg-primary" /></h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const ErrorNote = ({ children }: { children: React.ReactNode }) => (
  <p role="alert" className="rounded-md border border-danger/30 bg-danger/5 px-3 py-2.5 text-[13px] font-medium text-danger">{children}</p>
);
export const InfoNote = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-md border border-line bg-cream px-3 py-2.5 text-[13px] text-body">{children}</p>
);

/** Fixed 88 prefix + 11-digit BD mobile (§5.9). Value is the local 01… part. */
export function PhoneField({ value, onChange, required = false, placeholder = "01XXXXXXXXX", autoComplete = "tel" }: {
  value: string; onChange: (v: string) => void; required?: boolean; placeholder?: string; autoComplete?: string;
}) {
  return (
    <span className="flex overflow-hidden rounded-md border border-line bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/25">
      <span className="flex items-center border-r border-line bg-input px-3 text-sm font-bold text-ink" aria-hidden>+88</span>
      <input className="w-full min-w-0 px-3 py-2.5 text-sm text-ink outline-none placeholder:text-muted"
        inputMode="tel" autoComplete={autoComplete} required={required} placeholder={placeholder}
        aria-label="Phone number, Bangladesh, 11 digits starting 01" value={value}
        onChange={e => onChange(localPhone(e.target.value).slice(0, 11))} />
    </span>
  );
}
export const validBdPhone = (v: string) => /^01\d{9}$/.test(v);

/**
 * Searchable combobox (district, then thana). Typing filters; picking sets the
 * value; free text that matches nothing never becomes a value.
 */
export function SearchableSelect({ options, value, onChange, placeholder, disabled = false, emptyHint }: {
  options: string[]; value: string; onChange: (v: string) => void;
  placeholder: string; disabled?: boolean; emptyHint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? options.filter(o => o.toLowerCase().includes(q)) : options).slice(0, 60);
  }, [options, query]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); setQuery(""); } };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const pick = (v: string) => { onChange(v); setQuery(""); setOpen(false); };

  return (
    <div ref={box} className="relative">
      <input className="input pr-9 disabled:cursor-not-allowed disabled:bg-input disabled:text-muted"
        role="combobox" aria-expanded={open} aria-controls={id} aria-autocomplete="list"
        disabled={disabled} placeholder={disabled && emptyHint ? emptyHint : placeholder}
        value={open ? query : value}
        onFocus={() => { setOpen(true); setQuery(""); setHi(0); }}
        onChange={e => { setQuery(e.target.value); setOpen(true); setHi(0); }}
        onKeyDown={e => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHi(h => Math.min(h + 1, shown.length - 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setHi(h => Math.max(h - 1, 0)); }
          else if (e.key === "Enter" && open && shown[hi]) { e.preventDefault(); pick(shown[hi]); }
          else if (e.key === "Escape") { setOpen(false); setQuery(""); }
        }} />
      <Icon name="chevron" size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
      {open && !disabled && (
        <ul id={id} role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-md border border-line bg-white py-1 shadow-pop">
          {value && (
            <li><button type="button" className="w-full cursor-pointer px-3 py-2 text-left text-[13px] text-muted hover:bg-band"
              onClick={() => pick("")}>Clear selection</button></li>
          )}
          {shown.length === 0
            ? <li className="px-3 py-2.5 text-[13px] text-muted">No match found.</li>
            : shown.map((o, i) => (
              <li key={o} role="option" aria-selected={o === value}>
                <button type="button" onMouseEnter={() => setHi(i)} onClick={() => pick(o)}
                  className={`flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-sm ${i === hi ? "bg-cream text-ink" : "text-body"} ${o === value ? "font-bold text-primary" : ""}`}>
                  {o}{o === value && <Icon name="check" size={15} />}
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

export const ORDER_STEPS = ["pending", "confirmed", "processing", "shipped", "delivered"];

/** Status timeline — uses the API timeline when present, else derives it. */
export function OrderTimeline({ order }: { order: Order }) {
  const idx = ORDER_STEPS.indexOf(order.status);
  const steps = order.timeline?.length
    ? order.timeline
    : ORDER_STEPS.map((s, i) => ({ status: s, label: statusLabel(s), done: idx >= i, current: idx === i }));
  if (idx < 0 && !order.timeline?.length)
    return <InfoNote>This order is <b>{statusLabel(order.status)}</b>. Call us if you need help with it.</InfoNote>;
  return (
    <ol className="flex flex-col gap-0 sm:flex-row" aria-label="Order status">
      {steps.map((s, i) => (
        <li key={s.status} className="relative flex flex-1 gap-3 pb-5 last:pb-0 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center">
          {i < steps.length - 1 && (
            <span aria-hidden className={`absolute left-[13px] top-7 h-[calc(100%-24px)] w-0.5 sm:left-[calc(50%+16px)] sm:top-[13px] sm:h-0.5 sm:w-[calc(100%-32px)] ${steps[i + 1]?.done ? "bg-success" : "bg-line"}`} />
          )}
          <span className={`z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
            s.done ? "border-success bg-success text-white" : "border-line bg-white text-muted"} ${s.current ? "ring-4 ring-success/20" : ""}`}>
            {s.done ? <Icon name="check" size={14} /> : i + 1}
          </span>
          <span className={`pt-1 text-[13px] sm:pt-0 ${s.current ? "font-bold text-ink" : s.done ? "font-semibold text-body" : "text-muted"}`}>
            {s.label ?? statusLabel(s.status)}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OrderLines({ items }: { items: OrderLine[] }) {
  if (!items.length) return <p className="text-muted">Item details are not available for this order.</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((i, n) => {
        const unit = i.unit_price ?? i.price ?? 0;
        return (
          <li key={`${i.slug ?? i.title}-${n}`} className="flex items-center gap-3 py-3">
            <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-band">
              <PackArt title={i.title} category={i.type === "combo" ? "combo" : i.category_slug} slug={i.slug ?? i.title} imagePath={i.image_path} />
            </span>
            <span className="min-w-0 flex-1">
              {i.slug
                ? <Link href={i.type === "combo" ? `/combo/${i.slug}` : `/products/${i.slug}`}
                    className="line-clamp-2 text-[13.5px] font-semibold text-ink hover:text-primary">{i.title}</Link>
                : <span className="line-clamp-2 text-[13.5px] font-semibold text-ink">{i.title}</span>}
              <span className="mt-0.5 block text-xs text-muted">{i.sku ? `${i.sku} · ` : ""}{taka(unit)} × {i.quantity}</span>
            </span>
            <b className="shrink-0 text-sm text-ink">{taka(i.line_total ?? unit * i.quantity)}</b>
          </li>
        );
      })}
    </ul>
  );
}

/** Totals + payment instructions, shared by confirmation / tracking / account. */
export function OrderTotals({ order, bdtFormat = true }: { order: Order; bdtFormat?: boolean }) {
  const f = bdtFormat ? bdt : taka;
  const discount = order.discount ?? order.discount_total ?? 0;
  const p = order.payment;
  const row = (label: string, value: string, bold = false, tone = "") => (
    <p className={`flex justify-between gap-4 ${bold ? "text-[15px] font-bold text-ink" : "text-sm"}`}>
      <span className={bold ? "" : "text-muted"}>{label}</span><span className={tone}>{value}</span></p>
  );
  return (
    <div className="space-y-2">
      {order.subtotal !== undefined && row("Subtotal", f(order.subtotal))}
      {discount > 0 && row("Discount", `− ${f(discount)}`, false, "font-semibold text-success")}
      {order.delivery_charge !== undefined &&
        row("Delivery Charge", order.delivery_charge === 0 ? "Free" : f(order.delivery_charge))}
      <div className="border-t border-line pt-2">{row("Total", f(order.total), true, "text-primary")}</div>
      {p && (
        <div className="space-y-2 border-t border-line pt-3">
          {row("Payment", `${p.method === "cod" ? "Cash on Delivery" : p.method === "bkash" ? "bKash" : p.method === "online" ? "Online Payment" : statusLabel(p.method)}${
            p.advance_plan ? ` · ${p.advance_plan === 100 ? "Full advance" : `${p.advance_plan}% advance`}` : ""}`)}
          {p.status && row("Payment status", statusLabel(p.status))}
          {p.amount_due !== undefined && p.method !== "cod" && row("Advance due now", f(p.amount_due), false, "font-bold text-ink")}
          {p.amount_remaining !== undefined && p.amount_remaining > 0 && p.method !== "cod" &&
            row("Remaining on delivery", f(p.amount_remaining))}
          {p.trxid && row("bKash TrxID", p.trxid)}
          {(order.instructions || p.message || p.instructions) &&
            <InfoNote>{order.instructions || p.message || p.instructions}</InfoNote>}
        </div>
      )}
    </div>
  );
}

/** Orders table (§5.11: dark-green header), used on dashboard + orders page. */
export function OrdersTable({ orders }: { orders: Order[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="bg-brand text-white">
            {["Order ID", "Date", "Items", "Total", "Status", "Action"].map(h => (
              <th key={h} className="px-4 py-3 text-xs font-bold uppercase tracking-wide first:rounded-tl-lg last:rounded-tr-lg">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {orders.map(o => (
            <tr key={o.order_number} className="hover:bg-band">
              <td className="px-4 py-3 font-semibold text-ink">{o.order_number}</td>
              <td className="px-4 py-3 text-muted">{prettyDate(o.placed_at ?? o.created_at) || "—"}</td>
              <td className="px-4 py-3">{o.items?.reduce((n, i) => n + i.quantity, 0) ?? "—"}</td>
              <td className="px-4 py-3 font-bold text-primary">{taka(o.total)}</td>
              <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
              <td className="px-4 py-3">
                <span className="flex gap-3 text-[13px] font-semibold">
                  <Link className="text-primary hover:underline" href={`/account/orders/${encodeURIComponent(o.order_number)}`}>View</Link>
                  <Link className="text-brand hover:underline" href={`/track-order?order=${encodeURIComponent(o.order_number)}`}>Track</Link>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
