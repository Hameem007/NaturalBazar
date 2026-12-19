"use client";
/** Part 7 address book: list / add / edit / delete / default.
 *  The contract has GET/POST/DELETE /me/addresses and no PATCH, so an edit
 *  creates the replacement first and only then deletes the old row — a failed
 *  save can never lose the address. */
import { useCallback, useEffect, useState } from "react";
import {
  ErrorNote, Panel, PhoneField, SearchableSelect, asList, errMsg, localPhone, validBdPhone,
} from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { Badge, Button, EmptyState, Field, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch, getDistricts } from "@/lib/api";
import type { District } from "@/lib/types";

interface Address {
  id: number; full_name?: string; phone?: string; email?: string | null;
  address?: string; address_line?: string; district?: string | null;
  thana?: string | null; is_default?: boolean;
}
const BLANK = { full_name: "", phone: "", email: "", address: "", district: "", thana: "", is_default: false };

export default function AddressesPage() {
  const { customer, toast } = useStore();
  const [list, setList] = useState<Address[] | null>(null);
  const [districts, setDistricts] = useState<District[]>([]);
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setList(asList<Address>(await apiFetch("/me/addresses"), "addresses")); }
    catch (e) { setList([]); setError(errMsg(e, "Could not load your addresses.")); }
  }, []);
  useEffect(() => { load(); getDistricts().then(d => setDistricts(Array.isArray(d) ? d : [])).catch(() => {}); }, [load]);

  const start = (a?: Address) => {
    setError(""); setOpen(true); setEditing(a?.id ?? null);
    setForm(a ? {
      full_name: a.full_name ?? "", phone: localPhone(a.phone), email: a.email ?? "",
      address: a.address ?? a.address_line ?? "", district: a.district ?? "",
      thana: a.thana ?? "", is_default: !!a.is_default,
    } : { ...BLANK, full_name: customer?.full_name ?? "", phone: localPhone(customer?.phone),
      email: customer?.email ?? "", is_default: !(list?.length) });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form.full_name.trim()) return setError("Enter the name for this address.");
    if (!validBdPhone(form.phone)) return setError("Enter an 11-digit mobile number starting with 01.");
    if (!form.address.trim()) return setError("Enter the street address.");
    if (!form.district) return setError("Choose a district.");
    setBusy(true); setError("");
    const body = {
      full_name: form.full_name.trim(), phone: `+88${form.phone}`, email: form.email.trim() || null,
      address: form.address.trim(), district: form.district, thana: form.thana || null,
      is_default: form.is_default,
    };
    try {
      if (editing) {
        try { await apiFetch(`/me/addresses/${editing}`, { method: "PATCH", body }); }
        catch {
          await apiFetch("/me/addresses", { method: "POST", body });
          await apiFetch(`/me/addresses/${editing}`, { method: "DELETE" }).catch(() => {});
        }
      } else await apiFetch("/me/addresses", { method: "POST", body });
      toast(editing ? "Address updated." : "Address saved.");
      setOpen(false); setEditing(null); setForm(BLANK);
      await load();
    } catch (err) { setError(errMsg(err, "Could not save the address.")); }
    finally { setBusy(false); }
  }

  async function remove(a: Address) {
    if (!window.confirm(`Delete the ${a.district ?? "saved"} address for ${a.full_name ?? "you"}?`)) return;
    try { await apiFetch(`/me/addresses/${a.id}`, { method: "DELETE" }); toast("Address deleted."); await load(); }
    catch (e) { setError(errMsg(e, "Could not delete that address.")); }
  }

  const district = districts.find(d => d.name === form.district);
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Addresses</h1>
          <p className="mt-1 text-muted">Your default address fills checkout in for you.</p>
        </div>
        {!open && <Button type="button" onClick={() => start()}>+ Add address</Button>}
      </header>
      {error && <ErrorNote>{error}</ErrorNote>}

      {open && (
        <Panel title={editing ? "Edit Address" : "New Address"}>
          <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label="Full Name *">
              <input className="input" autoComplete="name" value={form.full_name}
                onChange={e => setForm(f => ({ ...f, full_name: e.target.value }))} />
            </Field>
            <Field label="Phone Number *">
              <PhoneField required value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} />
            </Field>
            <Field label="Email (optional)" className="sm:col-span-2">
              <input className="input" type="email" autoComplete="email" value={form.email}
                onChange={e => setForm(f => ({ ...f, email: e.target.value }))} />
            </Field>
            <Field label="Address *" className="sm:col-span-2">
              <textarea className="input min-h-[68px] resize-y" autoComplete="street-address"
                placeholder="House, road, area" value={form.address}
                onChange={e => setForm(f => ({ ...f, address: e.target.value }))} />
            </Field>
            <Field label="District *">
              <SearchableSelect options={districts.map(d => d.name)} value={form.district} placeholder="Search district…"
                onChange={v => setForm(f => ({ ...f, district: v, thana: "" }))} />
            </Field>
            <Field label="Thana (optional)">
              <SearchableSelect options={(district?.thanas ?? []).map(t => t.name)} value={form.thana}
                disabled={!form.district} emptyHint="Choose a district first" placeholder="Search thana…"
                onChange={v => setForm(f => ({ ...f, thana: v }))} />
            </Field>
            <label className="flex cursor-pointer items-center gap-2.5 text-[13px] font-semibold text-body sm:col-span-2">
              <input type="checkbox" checked={form.is_default} className="h-4 w-4 accent-[#f97316]"
                onChange={e => setForm(f => ({ ...f, is_default: e.target.checked }))} />
              Make this my default delivery address
            </label>
            <div className="flex gap-2.5 sm:col-span-2">
              <Button type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Save address"}</Button>
              <Button type="button" variant="ghost" onClick={() => { setOpen(false); setEditing(null); setError(""); }}>Cancel</Button>
            </div>
          </form>
        </Panel>
      )}

      {list === null ? <Skeleton className="h-48" />
        : list.length === 0 && !open ? (
          <div className="rounded-card-lg border border-line bg-white">
            <EmptyState title="No saved addresses yet"
              message="Save one and checkout becomes name, tap, done." />
            <p className="-mt-8 pb-10 text-center"><Button type="button" onClick={() => start()}>+ Add your first address</Button></p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {list.map(a => (
              <article key={a.id} className={`rounded-card-lg border bg-white p-5 shadow-card ${a.is_default ? "border-primary" : "border-line"}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-ink">{a.full_name || "Address"}</p>
                  {a.is_default && <Badge>Default</Badge>}
                </div>
                <address className="mt-2 space-y-1 text-sm not-italic text-body">
                  {a.phone && <p>{a.phone}</p>}
                  {a.email && <p className="text-muted">{a.email}</p>}
                  <p>{a.address ?? a.address_line}</p>
                  <p className="text-muted">{[a.thana, a.district].filter(Boolean).join(", ")}</p>
                </address>
                <div className="mt-4 flex gap-4 border-t border-line pt-3 text-[13px] font-bold">
                  <button type="button" onClick={() => start(a)} className="cursor-pointer text-primary hover:underline">Edit</button>
                  {!a.is_default && (
                    <button type="button" className="cursor-pointer text-brand hover:underline"
                      onClick={async () => {
                        // No PATCH in the contract: re-save as default, drop the old row.
                        try {
                          await apiFetch("/me/addresses", { method: "POST", body: {
                            full_name: a.full_name, phone: a.phone, email: a.email ?? null,
                            address: a.address ?? a.address_line, district: a.district,
                            thana: a.thana ?? null, is_default: true } });
                          await apiFetch(`/me/addresses/${a.id}`, { method: "DELETE" }).catch(() => {});
                          toast("Default address updated."); await load();
                        } catch (e) { setError(errMsg(e, "Could not set the default address.")); }
                      }}>Make default</button>
                  )}
                  <button type="button" onClick={() => remove(a)}
                    className="ml-auto flex cursor-pointer items-center gap-1 text-muted hover:text-danger">
                    <Icon name="trash" size={15} /> Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}
