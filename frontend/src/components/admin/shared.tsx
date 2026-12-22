"use client";
/** Shared admin plumbing: defensive list handling, loading/error states,
 *  backend-down instructions, badges and formatting. */
import { useCallback, useEffect, useState } from "react";
import { API_URL, ApiError, apiFetch } from "@/lib/api";
import { taka } from "@/lib/format";
import { Button, Skeleton } from "@/components/ui";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Row = Record<string, any>;

/** API may return [..], {items:[..]}, {results} or {<resource>:[..]} — accept all. */
export function asList(d: any): Row[] {
  if (Array.isArray(d)) return d;
  if (!d || typeof d !== "object") return [];
  for (const k of ["items", "results", "data", "rows"]) if (Array.isArray(d[k])) return d[k];
  const arr = Object.values(d).find(v => Array.isArray(v));
  return (arr as Row[]) ?? [];
}

export const labelize = (k: string) =>
  k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()).replace(/\bSlug\b/, "slug").replace(/\bSku\b/, "SKU").replace(/\bId\b/, "ID");

export function useAdminData<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState(0);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!path) { setLoading(false); return; }
    setLoading(true); setError(null);
    try { setData(await apiFetch<T>(path)); }
    catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setStatus(e instanceof ApiError ? e.status : 0);
    } finally { setLoading(false); }
  }, [path]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, setData, error, status, loading, reload };
}

/** Backend-down / auth / generic error, with the exact demo start commands. */
export function AdminError({ error, status, onRetry }: { error: string; status?: number; onRetry?: () => void }) {
  const down = !status;
  return (
    <div className="card border-danger/30 bg-danger/5 p-5" role="alert">
      <h3 className="font-bold text-danger">
        {down ? "The backend is not reachable" : status === 401 || status === 403 ? "Not authorised" : `Request failed (${status})`}
      </h3>
      <p className="mt-1 text-body">{error}</p>
      {down && (
        <div className="mt-3 space-y-2 text-[13px]">
          <p>The admin panel reads and writes real data, so unlike the storefront it has no offline demo fallback. Start the API, then retry:</p>
          <pre className="overflow-x-auto rounded-md bg-brand p-3 text-[12.5px] leading-relaxed text-cream">{`cd backend
pip install -r requirements.txt   # first time only
uvicorn app.main:app --reload --port 8000`}</pre>
          <p className="text-muted">Expected at <code className="font-mono">{API_URL}</code> (set <code className="font-mono">NEXT_PUBLIC_API_URL</code> in the frontend env if it runs elsewhere). The database seeds itself on first start, including the demo admin account.</p>
        </div>
      )}
      {(status === 401 || status === 403) && (
        <p className="mt-2 text-[13px] text-muted">Check the email/phone and password, or — if you were already signed in — your session may have expired or the account may not have the admin role. Log out and sign in again with an admin account.</p>
      )}
      {onRetry && <Button variant="outline" className="mt-4" onClick={onRetry}>Retry</Button>}
    </div>
  );
}

export const LoadingRows = ({ n = 5 }: { n?: number }) => (
  <div className="space-y-2" aria-label="Loading">{Array.from({ length: n }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}</div>
);

export function PageHead({ title, blurb, action }: { title: string; blurb?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-extrabold leading-tight text-ink">{title}</h1>
        <span className="mt-1.5 block h-[3px] w-12 rounded-full bg-primary" />
        {blurb && <p className="mt-2 max-w-2xl text-[13px] text-muted">{blurb}</p>}
      </div>
      {action}
    </div>
  );
}

const TONES: Record<string, string> = {
  active: "bg-success/10 text-success", approved: "bg-success/10 text-success", delivered: "bg-success/10 text-success",
  resolved: "bg-success/10 text-success", closed: "bg-input text-muted", paid: "bg-success/10 text-success",
  pending: "bg-primary/10 text-primary-hover", open: "bg-primary/10 text-primary-hover", draft: "bg-input text-muted",
  archived: "bg-input text-muted", cancelled: "bg-danger/10 text-danger", rejected: "bg-danger/10 text-danger",
  returned: "bg-danger/10 text-danger", confirmed: "bg-brand/10 text-brand", processing: "bg-brand/10 text-brand",
  shipped: "bg-brand/10 text-brand", in_progress: "bg-brand/10 text-brand", partial: "bg-primary/10 text-primary-hover",
  unpaid: "bg-danger/10 text-danger", admin: "bg-brand text-white",
};
export function StatusPill({ value }: { value: unknown }) {
  const v = String(value ?? "—");
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11.5px] font-bold ${TONES[v] ?? "bg-input text-body"}`}>{v.replace(/_/g, " ")}</span>;
}

/** One table cell, formatted by key/value shape. */
export function Cell({ k, v }: { k: string; v: any }) {
  if (v === null || v === undefined || v === "") return <span className="text-muted">—</span>;
  if (typeof v === "boolean") return <span className={v ? "font-semibold text-success" : "text-muted"}>{v ? "Yes" : "No"}</span>;
  if (k === "status" || k === "role") return <StatusPill value={v} />;
  if (typeof v === "number" && /(price|total|charge|discount|revenue|amount|subtotal)/.test(k) && !k.includes("count") && k !== "discount_value")
    return <span className="whitespace-nowrap font-semibold text-ink">{taka(v)}</span>;
  if (Array.isArray(v)) return <span>{v.length ? v.map(x => (typeof x === "object" ? x.product_slug ?? x.slug ?? x.title ?? "…" : x)).join(", ") : "—"}</span>;
  if (typeof v === "object") return <span className="text-muted">{Object.keys(v).length ? JSON.stringify(v).slice(0, 60) : "{}"}</span>;
  if (k === "stock_quantity" && typeof v === "number")
    return <span className={v === 0 ? "font-bold text-danger" : v <= 5 ? "font-bold text-primary-hover" : ""}>{v}</span>;
  return <span className="break-words">{String(v)}</span>;
}

export const tableWrap = "card overflow-x-auto";
export const thCls = "whitespace-nowrap px-2.5 py-3 text-left text-[11px] font-bold uppercase tracking-[0.06em] text-muted xl:px-3.5";
export const tdCls = "px-2.5 py-2.5 align-top text-[13px] text-body xl:px-3.5";
export const rowCls = "border-t border-line hover:bg-cream/60";

export function FilterPills({ value, options, onChange }: { value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <div className="mb-4 flex flex-wrap gap-1.5">
      {["", ...options].map(o => (
        <button key={o || "all"} type="button" onClick={() => onChange(o)} aria-pressed={value === o}
          className={`cursor-pointer rounded-full border px-3 py-1.5 text-[12.5px] font-semibold capitalize transition ${value === o ? "border-primary bg-primary text-white" : "border-line bg-white text-body hover:border-primary hover:text-primary"}`}>
          {(o || "all").replace(/_/g, " ")}
        </button>
      ))}
    </div>
  );
}
