"use client";
/** One usable CRUD for every catalog/CMS resource (see config.ts):
 *  searchable table -> slide-over style form generated from the field defs
 *  (text / number / boolean / select / textarea / comma list / JSON),
 *  delete with an explicit confirm step. Extra keys the API returns but the
 *  config does not know are shown read-only, never silently dropped. */
import { useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/context/StoreContext";
import { Button, EmptyState } from "@/components/ui";
import type { FieldDef, ResourceDef } from "./config";
import { AdminError, Cell, LoadingRows, PageHead, asList, labelize, rowCls, tableWrap, tdCls, thCls, useAdminData, type Row } from "./shared";

const HIDDEN = new Set(["children", "brand_name", "rating_average", "rating_count", "sold_count", "created_at",
  "updated_at", "used_count", "category_id", "subcategory_id", "brand_id", "product_group_id", "parent_id", "type"]);

type Draft = Record<string, string | boolean>;
function toDraft(def: ResourceDef, row: Row | null): Draft {
  const d: Draft = {};
  for (const f of def.fields) {
    const v = row?.[f.key];
    if (f.type === "boolean") d[f.key] = row ? !!v : f.key === "is_active" ? true : false;
    else if (f.type === "json") d[f.key] = v === undefined || v === null ? (f.key === "items" ? "[]" : "{}") : JSON.stringify(v, null, 2);
    else if (f.type === "csv") d[f.key] = Array.isArray(v) ? v.join(", ") : v ?? "";
    else if (v === null || v === undefined) d[f.key] = f.type === "select" && f.options?.length ? (row ? "" : f.options[0]) : "";
    else d[f.key] = String(v);
  }
  return d;
}
/** Draft -> API payload. Throws a human message on bad JSON / numbers. */
function toPayload(def: ResourceDef, draft: Draft, isNew: boolean): Row {
  const out: Row = {};
  for (const f of def.fields) {
    const raw = draft[f.key];
    const name = f.label ?? labelize(f.key);
    if (f.type === "boolean") { out[f.key] = !!raw; continue; }
    const s = String(raw ?? "").trim();
    if (f.type === "json") {
      if (!s) { if (!isNew) continue; out[f.key] = f.key === "items" ? [] : {}; continue; }
      try { out[f.key] = JSON.parse(s); } catch { throw new Error(`${name} is not valid JSON — check commas and quotes.`); }
      continue;
    }
    if (f.type === "csv") { out[f.key] = s ? s.split(",").map(x => x.trim()).filter(Boolean) : []; continue; }
    if (s === "") {
      if (f.required) throw new Error(`${name} is required.`);
      if (!isNew) out[f.key] = null;   // explicit clear on edit; omit on create so DB defaults apply
      continue;
    }
    if (f.type === "number") {
      const n = Number(s);
      if (!Number.isFinite(n)) throw new Error(`${name} must be a number.`);
      out[f.key] = n; continue;
    }
    out[f.key] = s;
  }
  return out;
}

function FieldInput({ f, value, onChange }: { f: FieldDef; value: string | boolean; onChange: (v: string | boolean) => void }) {
  const name = f.label ?? labelize(f.key);
  if (f.type === "boolean") return (
    <label className="flex cursor-pointer items-center gap-2.5 rounded-md border border-line bg-white px-3 py-2.5">
      <input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} className="h-4 w-4 accent-[#f97316]" />
      <span className="text-[13px] font-semibold text-ink">{name}</span>
    </label>
  );
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-ink">{name}{f.required && <span className="text-danger"> *</span>}</span>
      {f.type === "select" ? (
        <select className="input" value={String(value)} onChange={e => onChange(e.target.value)}>
          {!f.options?.includes("") && <option value="">—</option>}
          {(f.options ?? []).map(o => <option key={o} value={o}>{o === "" ? "— none —" : o.replace(/_/g, " ")}</option>)}
        </select>
      ) : f.type === "textarea" || f.type === "json" ? (
        <textarea className={`input min-h-[110px] ${f.type === "json" ? "font-mono text-[12.5px]" : ""}`} value={String(value)}
          placeholder={f.placeholder} onChange={e => onChange(e.target.value)} spellCheck={f.type !== "json"} />
      ) : (
        <input className="input" type={f.type === "number" ? "number" : "text"} step={f.type === "number" ? "any" : undefined}
          value={String(value)} placeholder={f.placeholder} onChange={e => onChange(e.target.value)} />
      )}
      {f.help && <span className="mt-1 block text-[12px] leading-snug text-muted">{f.help}</span>}
    </label>
  );
}

export function ResourceCrud({ def }: { def: ResourceDef }) {
  const { toast } = useStore();
  const { data, error, status, loading, reload } = useAdminData(`/admin/${def.resource}`);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Row | "new" | null>(null);
  const [draft, setDraft] = useState<Draft>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Row | null>(null);
  const [showAll, setShowAll] = useState(false);

  const rows = useMemo(() => asList(data), [data]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    const keys = def.searchKeys ?? def.columns;
    return rows.filter(r => keys.some(k => String(r[k] ?? "").toLowerCase().includes(q)) || String(r.id ?? "") === q);
  }, [rows, query, def]);
  const visible = showAll ? filtered : filtered.slice(0, 60);
  const titleOf = (r: Row) => r.title ?? r.name ?? r.code ?? r.key ?? r.customer_name ?? r.slug ?? `#${r.id}`;

  function open(row: Row | "new") {
    setEditing(row); setFormError(null); setConfirmDelete(null);
    setDraft(toDraft(def, row === "new" ? null : row));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setFormError(null);
    try {
      const isNew = editing === "new";
      const body = toPayload(def, draft, isNew);
      await apiFetch(isNew ? `/admin/${def.resource}` : `/admin/${def.resource}/${(editing as Row).id}`,
        { method: isNew ? "POST" : "PATCH", body });
      toast(isNew ? `${labelize(def.singular)} created` : `${labelize(def.singular)} saved`);
      setEditing(null); await reload();
    } catch (err) { setFormError(err instanceof Error ? err.message : "Save failed."); }
    finally { setBusy(false); }
  }
  async function remove(row: Row) {
    setBusy(true);
    try {
      await apiFetch(`/admin/${def.resource}/${row.id}`, { method: "DELETE" });
      toast(`Deleted ${titleOf(row)} (archived where the table supports it)`);
      setConfirmDelete(null); setEditing(null); await reload();
    } catch (err) { toast(err instanceof Error ? err.message : "Delete failed.", "error"); }
    finally { setBusy(false); }
  }

  if (editing) {
    const isNew = editing === "new";
    const extras = isNew ? [] : Object.entries(editing as Row)
      .filter(([k]) => k !== "id" && !HIDDEN.has(k) && !def.fields.some(f => f.key === k));
    return (
      <div>
        <PageHead title={isNew ? `New ${def.singular}` : `Edit: ${titleOf(editing as Row)}`}
          blurb={isNew ? def.blurb : `ID ${(editing as Row).id}${(editing as Row).slug ? ` · /${(editing as Row).slug}` : ""} — changes go live as soon as you save.`}
          action={<Button variant="ghost" onClick={() => setEditing(null)}>← Back to {def.label.toLowerCase()}</Button>} />
        <form onSubmit={save} className="card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {def.fields.map(f => (
              <div key={f.key} className={f.wide ? "sm:col-span-2" : ""}>
                <FieldInput f={f} value={draft[f.key] ?? ""} onChange={v => setDraft(d => ({ ...d, [f.key]: v }))} />
              </div>
            ))}
          </div>
          {extras.length > 0 && (
            <details className="mt-5 rounded-md bg-band px-4 py-3 text-[12.5px]">
              <summary className="cursor-pointer font-semibold text-ink">Other fields returned by the API (read-only here)</summary>
              <pre className="mt-2 overflow-x-auto font-mono text-[12px] text-muted">{JSON.stringify(Object.fromEntries(extras), null, 2)}</pre>
            </details>
          )}
          {formError && <p className="mt-4 rounded-md bg-danger/10 px-4 py-3 font-medium text-danger" role="alert">{formError}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <Button type="submit" disabled={busy} className="px-6 py-3">{busy ? "Saving…" : isNew ? `Create ${def.singular}` : "Save changes"}</Button>
            <Button type="button" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            {!isNew && (confirmDelete ? (
              <span className="ml-auto flex items-center gap-2 text-[13px]">
                <span className="font-semibold text-danger">Delete “{titleOf(editing as Row)}”?</span>
                <Button type="button" variant="danger" disabled={busy} onClick={() => remove(editing as Row)}>Yes, delete</Button>
                <Button type="button" variant="ghost" onClick={() => setConfirmDelete(null)}>Keep</Button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(editing as Row)}
                className="ml-auto cursor-pointer text-[13px] font-semibold text-danger hover:underline">Delete…</button>
            ))}
          </div>
        </form>
      </div>
    );
  }

  return (
    <div>
      <PageHead title={def.label} blurb={def.blurb}
        action={<Button onClick={() => open("new")}>+ New {def.singular}</Button>} />
      {error ? <AdminError error={error} status={status} onRetry={reload} /> : loading ? <LoadingRows /> : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <input className="input max-w-[320px]" placeholder={`Search ${def.label.toLowerCase()}…`} value={query}
              onChange={e => { setQuery(e.target.value); setShowAll(false); }} aria-label={`Search ${def.label}`} />
            <span className="text-[13px] text-muted">{filtered.length} of {rows.length}</span>
            <button type="button" onClick={reload} className="cursor-pointer text-[13px] font-semibold text-primary hover:underline">Refresh</button>
          </div>
          {confirmDelete && (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-md bg-danger/10 px-4 py-3 text-[13px]" role="alert">
              <span className="font-semibold text-danger">Delete “{titleOf(confirmDelete)}”? Products/combos are archived, not erased, so old orders keep their history.</span>
              <Button variant="danger" disabled={busy} onClick={() => remove(confirmDelete)}>Yes, delete</Button>
              <Button variant="ghost" onClick={() => setConfirmDelete(null)}>Keep</Button>
            </div>
          )}
          {filtered.length === 0 ? (
            <div className="card"><EmptyState title={rows.length ? "Nothing matches that search" : `No ${def.label.toLowerCase()} yet`}
              message={rows.length ? "Try a different word, slug or SKU." : `Create the first ${def.singular} with the button above.`} /></div>
          ) : (
            <div className={tableWrap}>
              <table className="w-full min-w-[640px] border-collapse">
                <thead className="bg-band"><tr>
                  <th className={thCls}>ID</th>
                  {def.columns.map(c => <th key={c} className={thCls}>{labelize(c)}</th>)}
                  <th className={`${thCls} text-right`}>Actions</th>
                </tr></thead>
                <tbody>
                  {visible.map(r => (
                    <tr key={r.id ?? titleOf(r)} className={rowCls}>
                      <td className={`${tdCls} text-muted`}>{r.id ?? "—"}</td>
                      {def.columns.map((c, i) => (
                        <td key={c} className={`${tdCls} ${i === 0 ? "font-semibold text-ink" : ""}`}><Cell k={c} v={r[c]} /></td>
                      ))}
                      <td className={`${tdCls} whitespace-nowrap text-right`}>
                        <button type="button" onClick={() => open(r)} className="cursor-pointer font-bold text-primary hover:underline">Edit</button>
                        <button type="button" onClick={() => setConfirmDelete(r)} className="ml-3 cursor-pointer font-semibold text-danger hover:underline">Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!showAll && filtered.length > visible.length && (
            <Button variant="outline" className="mt-4" onClick={() => setShowAll(true)}>Show all {filtered.length}</Button>
          )}
        </>
      )}
    </div>
  );
}
