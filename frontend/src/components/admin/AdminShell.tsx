"use client";
/** Admin guard + sidebar. Uses the store auth (nb_token / nb_customer):
 *  no admin session -> login form posting /auth/login right here, so the
 *  owner never has to go through the customer login page. The backend
 *  re-checks role=admin on every /admin/* call — this guard is UX, not security. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import type { AuthSession } from "@/lib/types";
import { useStore } from "@/context/StoreContext";
import { Button, Field, Skeleton } from "@/components/ui";
import { ADMIN_NAV } from "./config";
import { AdminError } from "./shared";

const IS_DEV = process.env.NODE_ENV !== "production";
/* Seeded demo admin (CONTRACT.md). Shown in development only; the README
   tells the owner to change it before anything real goes live. */
const DEMO = { identifier: "admin@naturalbazar.demo", password: "Admin1234!" };

function AdminLogin() {
  const { customer, setSession, logout, toast } = useStore();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; status: number } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const s = await apiFetch<AuthSession>("/auth/login", { method: "POST", body: { identifier: identifier.trim(), password }, token: null });
      if (s.customer?.role !== "admin") {
        setError({ msg: `That account (${s.customer?.email ?? s.customer?.phone ?? "customer"}) signed in fine, but it does not have the admin role, so the panel stays closed.`, status: 403 });
        return;
      }
      setSession(s); toast(`Welcome back, ${s.customer.full_name}`);
    } catch (err) {
      setError({ msg: err instanceof Error ? err.message : "Login failed.", status: (err as { status?: number })?.status ?? 0 });
    } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-[440px] py-10">
      <div className="card overflow-hidden">
        <div className="bg-brand px-6 py-5 text-cream">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Natural Bazar</p>
          <h1 className="mt-1 text-xl font-extrabold">Store admin</h1>
          <p className="mt-1 text-[13px] text-cream/75">Products, orders, homepage and every integration setting — no code edits needed.</p>
        </div>
        <form onSubmit={submit} className="space-y-4 p-6">
          {customer && customer.role !== "admin" && (
            <p className="rounded-md bg-cream px-3.5 py-2.5 text-[13px] text-body">
              You are signed in as <strong className="text-ink">{customer.full_name}</strong> (customer). Sign in below with an admin
              account to continue — this replaces the current session — or{" "}
              <button type="button" className="cursor-pointer font-semibold text-primary hover:underline" onClick={logout}>log out</button>.
            </p>
          )}
          <Field label="Email or phone">
            <input className="input" autoComplete="username" required value={identifier}
              onChange={e => setIdentifier(e.target.value)} placeholder="admin@naturalbazar.demo" />
          </Field>
          <Field label="Password">
            <input className="input" type="password" autoComplete="current-password" required value={password}
              onChange={e => setPassword(e.target.value)} />
          </Field>
          {error && <AdminError error={error.msg} status={error.status} />}
          <Button type="submit" disabled={busy} className="w-full py-3">{busy ? "Signing in…" : "Sign in to admin"}</Button>
          {IS_DEV && (
            <div className="rounded-md border border-dashed border-primary/50 bg-cream px-3.5 py-3 text-[12.5px] text-body">
              <strong className="text-ink">Demo admin (development only):</strong>{" "}
              <code className="font-mono">{DEMO.identifier}</code> / <code className="font-mono">{DEMO.password}</code>
              <button type="button" className="ml-2 cursor-pointer font-bold text-primary hover:underline"
                onClick={() => { setIdentifier(DEMO.identifier); setPassword(DEMO.password); }}>Fill it in</button>
              <span className="mt-1 block text-muted">Change this password before the store takes real orders. This hint never renders in a production build.</span>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { customer, token, hydrated, logout } = useStore();
  const pathname = usePathname() ?? "/admin";
  const current = pathname.replace(/^\/admin\/?/, "").split("/")[0];

  if (!hydrated) return <div className="wrap py-10"><Skeleton className="mx-auto h-64 max-w-[440px]" /></div>;
  if (!token || customer?.role !== "admin") return <div className="wrap"><AdminLogin /></div>;

  const groups = [...new Set(ADMIN_NAV.map(n => n.group))];
  const link = (slug: string, label: string, mobile = false) => {
    const on = current === slug;
    return (
      <Link key={slug || "dashboard"} href={slug ? `/admin/${slug}` : "/admin"} aria-current={on ? "page" : undefined}
        className={mobile
          ? `whitespace-nowrap rounded-full border px-3 py-1.5 text-[12.5px] font-semibold ${on ? "border-primary bg-primary text-white" : "border-line bg-white text-body"}`
          : `block rounded-md px-3 py-2 text-[13.5px] font-medium transition ${on ? "bg-primary font-bold text-white" : "text-cream/85 hover:bg-white/10 hover:text-white"}`}>
        {label}
      </Link>
    );
  };

  return (
    <div className="bg-band">
      <div className="wrap flex gap-6 py-5 md:py-7">
        <aside className="sticky top-5 hidden max-h-[calc(100vh-40px)] w-[212px] shrink-0 flex-col overflow-y-auto rounded-card-lg bg-brand p-4 lg:flex">
          <p className="px-3 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Natural Bazar</p>
          <p className="px-3 pb-3 text-[15px] font-extrabold text-white">Store admin</p>
          <nav aria-label="Admin" className="flex-1 space-y-4">
            {groups.map(g => (
              <div key={g}>
                <p className="px-3 pb-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-cream/45">{g}</p>
                <div className="space-y-0.5">{ADMIN_NAV.filter(n => n.group === g).map(n => link(n.slug, n.label))}</div>
              </div>
            ))}
          </nav>
          <div className="mt-5 border-t border-white/10 px-3 pt-3 text-[12.5px] text-cream/70">
            <p className="truncate font-semibold text-cream">{customer.full_name}</p>
            <p className="truncate">{customer.email ?? customer.phone}</p>
            <div className="mt-2 flex gap-3">
              <Link href="/" className="font-semibold text-primary hover:underline">View store</Link>
              <button type="button" onClick={logout} className="cursor-pointer font-semibold text-cream/85 hover:text-white hover:underline">Log out</button>
            </div>
          </div>
        </aside>
        <section className="min-w-0 flex-1">
          <nav aria-label="Admin" className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:hidden">
            {ADMIN_NAV.map(n => link(n.slug, n.label, true))}
          </nav>
          {children}
          <div className="mt-8 flex items-center justify-between text-[12.5px] text-muted lg:hidden">
            <span>Signed in as {customer.full_name}</span>
            <button type="button" onClick={logout} className="cursor-pointer font-semibold text-primary">Log out</button>
          </div>
        </section>
      </div>
    </div>
  );
}
