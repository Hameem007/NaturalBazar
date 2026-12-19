"use client";
/** Admin -> Settings (the "set it up later, no code" page).
 *  Renders whatever groups GET /admin/settings returns, in a sensible order,
 *  with masked secrets, provider selects and a plain-English guide per group.
 *  Save is per group: PUT /admin/settings {values:{key:value}}.
 *  Secrets: the API only ever sends "••••1234"; a blank box means "keep the
 *  saved value" and is omitted from the payload entirely (the backend also
 *  ignores masked placeholders, belt and braces). Clearing is explicit. */
import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useStore } from "@/context/StoreContext";
import { Button } from "@/components/ui";
import { AdminError, LoadingRows, PageHead, labelize, useAdminData } from "./shared";

interface Setting {
  key: string; value: unknown; is_secret?: boolean; masked?: boolean;
  label?: string; type?: string; options?: unknown; help_text?: string | null; group?: string;
}
type Groups = Record<string, Setting[]>;

const ORDER = ["store", "delivery", "payment_cod", "payment_bkash", "payment_online", "advance_plans", "advance",
  "otp", "sms", "email", "auth", "chat", "analytics"];
const TITLES: Record<string, string> = {
  store: "Store", delivery: "Delivery", payment_cod: "Payment — Cash on Delivery",
  payment_bkash: "Payment — bKash", payment_online: "Payment — Online gateway",
  advance_plans: "Advance payment plans", advance: "Advance payment plans",
  otp: "OTP login (phone code)", sms: "SMS notifications", email: "Email (SMTP)",
  auth: "Sign-in", chat: "Chat button", analytics: "Analytics & pixels",
};
/** Options used only if the API does not send its own. */
const KNOWN_OPTIONS: Record<string, string[]> = {
  "otp.provider": ["demo", "twilio", "local_bd_sms", "custom"],
  "sms.provider": ["demo", "twilio", "local_bd_sms", "custom"],
  "payment_bkash.mode": ["manual", "api"],
  "payment_bkash.account_type": ["merchant", "personal"],
  "payment_online.provider": ["sslcommerz", "stripe", "custom"],
  "delivery.mode": ["flat", "district"],
  "chat.provider": ["whatsapp", "messenger", "crisp", "tawk", "custom"],
};
const GUIDES: Record<string, string[]> = {
  store: ["Name, hotline, WhatsApp and address shown in the header, footer and invoices. Change the demo phone/email before launch."],
  delivery: ["Flat mode charges everyone the same (the demo ships at ৳70). District mode uses each district's own charge. “Free delivery above” of 0 means the offer is off."],
  payment_cod: ["Works out of the box — no account or keys needed. Customers pay the courier; you track the amount due on each order."],
  payment_bkash: [
    "Manual mode (default, works today): checkout shows your bKash number and the advance amount; the customer sends the money and types the TrxID, which lands on the order for you to verify in the bKash app. Just replace the demo number with your real merchant/personal number.",
    "API mode: for a bKash merchant checkout integration. Paste the app key/secret, username and password from bKash, keep Sandbox on while testing, then switch the base URL to production. Until those keys exist, leave the mode on manual.",
  ],
  payment_online: [
    "SSLCommerz is the usual choice in Bangladesh (cards + mobile banking). Create a sandbox store at sandbox.sslcommerz.com, paste the Store ID and Store Password here, keep Sandbox on and place a test order. When SSLCommerz approves your live store, swap in the live credentials, turn Sandbox off and point the base URL at the live gateway.",
    "Until keys are saved, online orders are still accepted as payment-pending with setup instructions, so checkout never dead-ends. The success/fail/IPN URLs must be publicly reachable in production — localhost only works for local testing.",
  ],
  advance_plans: ["How much a bKash/online customer pays up front: 50%, 75% or the full amount, with the rest due on delivery. Cash on delivery ignores these."],
  advance: ["How much a bKash/online customer pays up front: 50%, 75% or the full amount, with the rest due on delivery."],
  otp: [
    "Demo provider (default): no SMS is sent and nothing is charged — in development the code comes back in the API response so you can test phone login end to end. Never run demo mode on a live store: anyone could read the code.",
    "Going live: pick your SMS provider (a local Bangladeshi SMS gateway is usually cheapest for +88 numbers; Twilio also works), paste its API key/secret, sender ID and base URL, and test with your own number first.",
  ],
  sms: ["Optional order-confirmation texts, separate from OTP so you can use a different provider or sender ID. Off by default; demo mode sends nothing."],
  email: ["Optional order emails through any SMTP provider (your hosting mail, Google Workspace, Resend, SES…). Use an app password where the provider offers one, never your main account password."],
  auth: ["Email/phone + password always works. Google sign-in needs a Google Cloud OAuth client: paste the client ID/secret and register the redirect URL in Google's console exactly as written here."],
  chat: ["The floating chat button. WhatsApp needs only a number; Messenger/Crisp/Tawk need the page or widget ID from that service."],
  analytics: ["Paste IDs, not code snippets. GA4/GTM/Meta pixel IDs are public by design; the Meta Conversions API token is a secret and stays server-side."],
};

const optionsOf = (s: Setting): string[] | null => {
  const raw = Array.isArray(s.options) ? s.options : KNOWN_OPTIONS[s.key];
  if (!raw?.length) return null;
  return raw.map(o => (typeof o === "string" ? o : String((o as { value?: unknown; slug?: unknown }).value ?? (o as { slug?: unknown }).slug ?? o)));
};
const isSecret = (s: Setting) => !!s.is_secret || s.type === "password";
const isBool = (s: Setting) => s.type === "boolean" || typeof s.value === "boolean";

export function SettingsForm() {
  const { toast } = useStore();
  const { data, setData, error, status, loading, reload } = useAdminData<{ groups?: Groups } & Record<string, unknown>>("/admin/settings");
  const [draft, setDraft] = useState<Record<string, string | boolean>>({});
  const [clearing, setClearing] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [groupError, setGroupError] = useState<Record<string, string>>({});
  const [savedAt, setSavedAt] = useState<Record<string, string>>({});

  const groups: Groups = useMemo(() => {
    const g = (data?.groups ?? (data && typeof data === "object" ? data : {})) as Groups;
    return Object.fromEntries(Object.entries(g).filter(([, v]) => Array.isArray(v)));
  }, [data]);
  const names = useMemo(() => [...ORDER.filter(n => groups[n]), ...Object.keys(groups).filter(n => !ORDER.includes(n))], [groups]);

  useEffect(() => {
    const d: Record<string, string | boolean> = {};
    Object.values(groups).flat().forEach(s => {
      d[s.key] = isSecret(s) ? "" : isBool(s) ? !!s.value : s.value === null || s.value === undefined ? "" : String(s.value);
    });
    setDraft(d); setClearing({});
  }, [groups]);

  async function saveGroup(name: string) {
    setSaving(name); setGroupError(e => ({ ...e, [name]: "" }));
    try {
      const values: Record<string, unknown> = {};
      for (const s of groups[name]) {
        const v = draft[s.key];
        if (isSecret(s)) {
          if (clearing[s.key]) values[s.key] = "";
          else if (typeof v === "string" && v.trim() !== "" && !v.startsWith("••••")) values[s.key] = v.trim();
          continue; // blank = leave the saved secret unchanged
        }
        if (isBool(s)) { values[s.key] = !!v; continue; }
        if (s.type === "number") {
          const t = String(v ?? "").trim();
          if (t === "") continue;
          const n = Number(t);
          if (!Number.isFinite(n)) throw new Error(`${s.label ?? labelize(s.key)} must be a number.`);
          values[s.key] = n; continue;
        }
        values[s.key] = String(v ?? "");
      }
      const res = await apiFetch<{ groups?: Groups; updated?: string[]; ignored?: string[] }>("/admin/settings", { method: "PUT", body: { values } });
      if (res?.groups) setData(res as never); else await reload();
      setSavedAt(t => ({ ...t, [name]: new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) }));
      toast(`${TITLES[name] ?? labelize(name)} settings saved${res?.ignored?.length ? ` (${res.ignored.length} unchanged secret${res.ignored.length > 1 ? "s" : ""} kept)` : ""}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Save failed.";
      setGroupError(e => ({ ...e, [name]: msg })); toast(msg, "error");
    } finally { setSaving(null); }
  }

  if (error) return (<div><PageHead title="Settings" blurb="Every integration lives here — OTP, bKash, the online gateway, chat, analytics." />
    <AdminError error={error} status={status} onRetry={reload} /></div>);
  if (loading) return (<div><PageHead title="Settings" /><LoadingRows n={8} /></div>);

  return (
    <div>
      <PageHead title="Settings"
        blurb="Set the store up here, not in code. Demo-safe defaults are already in: cash on delivery on, bKash manual, OTP in demo mode, online gateway waiting for keys. Each card saves on its own. Secret keys are never sent back to the browser — you only ever see the last four characters." />
      <nav aria-label="Setting groups" className="mb-5 flex flex-wrap gap-1.5">
        {names.map(n => (
          <a key={n} href={`#settings-${n}`} className="rounded-full border border-line bg-white px-3 py-1.5 text-[12.5px] font-semibold text-body hover:border-primary hover:text-primary">
            {TITLES[n] ?? labelize(n)}
          </a>
        ))}
      </nav>
      {names.length === 0 && <AdminError error="The API answered, but returned no setting groups. The backend seeds its settings on first start — restart it and retry." onRetry={reload} />}
      <div className="space-y-5">
        {names.map(name => (
          <section key={name} id={`settings-${name}`} className="card scroll-mt-24 overflow-hidden">
            <div className="border-b border-line bg-cream/70 px-5 py-4">
              <h2 className="text-[16px] font-extrabold text-ink">{TITLES[name] ?? labelize(name)}</h2>
              {(GUIDES[name] ?? []).map((g, i) => <p key={i} className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-body">{g}</p>)}
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              {groups[name].map(s => {
                const opts = optionsOf(s);
                const label = s.label ?? labelize(s.key.split(".").slice(1).join(".") || s.key);
                const wide = s.type === "text" || /template|instructions|greeting|note/.test(s.key);
                const set = (v: string | boolean) => setDraft(d => ({ ...d, [s.key]: v }));
                return (
                  <div key={s.key} className={wide ? "sm:col-span-2" : ""}>
                    {isBool(s) ? (
                      <label className="flex h-full cursor-pointer items-center gap-2.5 rounded-md border border-line bg-white px-3 py-2.5">
                        <input type="checkbox" checked={!!draft[s.key]} onChange={e => set(e.target.checked)} className="h-4 w-4 shrink-0 accent-[#f97316]" />
                        <span className="text-[13px] font-semibold text-ink">{label}</span>
                      </label>
                    ) : (
                      <label className="block">
                        <span className="mb-1.5 flex flex-wrap items-baseline gap-2 text-[13px] font-semibold text-ink">
                          {label}
                          {isSecret(s) && <span className="rounded-full bg-brand/10 px-2 py-px text-[10.5px] font-bold uppercase tracking-wide text-brand">secret</span>}
                          <code className="font-mono text-[11px] font-normal text-muted">{s.key}</code>
                        </span>
                        {opts && !isSecret(s) ? (
                          <select className="input" value={String(draft[s.key] ?? "")} onChange={e => set(e.target.value)}>
                            {!opts.includes(String(draft[s.key] ?? "")) && <option value={String(draft[s.key] ?? "")}>{String(draft[s.key] ?? "—") || "—"}</option>}
                            {opts.map(o => <option key={o} value={o}>{o.replace(/_/g, " ")}</option>)}
                          </select>
                        ) : wide && !isSecret(s) ? (
                          <textarea className="input min-h-[76px]" value={String(draft[s.key] ?? "")} onChange={e => set(e.target.value)} />
                        ) : (
                          <input className="input"
                            type={isSecret(s) ? "password" : s.type === "number" ? "number" : "text"}
                            step={s.type === "number" ? "any" : undefined}
                            autoComplete={isSecret(s) ? "new-password" : "off"}
                            disabled={!!clearing[s.key]}
                            placeholder={isSecret(s) ? (s.value ? `${String(s.value)} — saved, leave blank to keep it` : "Not set yet — paste the key here") : undefined}
                            value={String(draft[s.key] ?? "")} onChange={e => set(e.target.value)} />
                        )}
                      </label>
                    )}
                    {s.help_text && <p className="mt-1 text-[12px] leading-snug text-muted">{s.help_text}</p>}
                    {isSecret(s) && !!s.value && (
                      <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-[12px] text-muted">
                        <input type="checkbox" checked={!!clearing[s.key]} className="accent-[#e11d2e]"
                          onChange={e => setClearing(c => ({ ...c, [s.key]: e.target.checked }))} />
                        Clear the saved value on save (blank box alone keeps it)
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
            {groupError[name] && <p className="mx-5 mb-3 rounded-md bg-danger/10 px-4 py-3 text-[13px] font-medium text-danger" role="alert">{groupError[name]}</p>}
            <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3.5">
              <Button onClick={() => saveGroup(name)} disabled={saving === name}>
                {saving === name ? "Saving…" : `Save ${TITLES[name] ?? labelize(name)}`}
              </Button>
              {savedAt[name] && <span className="text-[12.5px] font-semibold text-success">Saved at {savedAt[name]} — live immediately, no restart.</span>}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-5 rounded-md bg-brand px-5 py-4 text-[13px] leading-relaxed text-cream/85">
        <strong className="text-white">Before real orders:</strong> change the demo admin password, put your real bKash number in,
        move OTP off the demo provider, and keep gateway sandbox mode on until a test order has gone through end to end.
        Keys saved here live in the backend database — back that database up, and never paste a live secret into chat or code.
      </p>
    </div>
  );
}
