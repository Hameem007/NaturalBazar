"use client";
/** Part 7 dashboard (§5.11): 6 pastel stat cards 3×2, then recent orders.
 *  GET /me/dashboard first; if that fails the same numbers are derived from
 *  orders/wishlist/tickets. Cart Items always comes from the browser cart —
 *  the backend reports 0 because the cart lives in localStorage. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { ErrorNote, OrdersTable, Panel, asList, errMsg, type Order } from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { ButtonLink, EmptyState, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import { taka } from "@/lib/format";

interface Stats { total: number; running: number; wishlist: number; spent: number; tickets: number }
const RUNNING = ["pending", "confirmed", "processing", "shipped"];
const num = (...v: unknown[]) => { for (const x of v) if (x !== undefined && x !== null && !Number.isNaN(Number(x))) return Number(x); return 0; };

export default function AccountPage() {
  const { customer, count, openCart } = useStore();
  const [stats, setStats] = useState<Stats | null>(null);
  const [recent, setRecent] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [derived, setDerived] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const d = await apiFetch<Record<string, unknown>>("/me/dashboard");
        const s = { ...d, ...((d.stats as Record<string, unknown>) ?? {}) };
        if (!live) return;
        setStats({
          total: num(s.total_orders_placed, s.total_orders, s.orders),
          running: num(s.running_orders, s.running),
          wishlist: num(s.wishlist_items, s.wishlist),
          spent: num(s.amount_spent, s.total_spent, s.spent),
          tickets: num(s.opened_tickets, s.open_tickets, s.tickets),
        });
        setRecent(asList<Order>(d.recent_orders ?? d, "recent_orders", "orders").slice(0, 5));
      } catch (dashErr) {
        try {
          const [o, w, t] = await Promise.all([
            apiFetch("/me/orders").catch(() => null),
            apiFetch("/me/wishlist").catch(() => null),
            apiFetch("/me/tickets").catch(() => null),
          ]);
          if (!o && !w && !t) throw dashErr;
          const orders = asList<Order>(o, "orders");
          const tickets = asList<{ status?: string }>(t, "tickets");
          if (!live) return;
          setDerived(true);
          setStats({
            total: orders.length,
            running: orders.filter(x => RUNNING.includes(x.status)).length,
            wishlist: asList(w, "wishlist").length,
            spent: orders.filter(x => x.status !== "cancelled").reduce((n, x) => n + (x.total ?? 0), 0),
            tickets: tickets.filter(x => ["open", "in_progress"].includes(x.status ?? "open")).length,
          });
          setRecent(orders.slice(0, 5));
        } catch (e) { if (live) setError(errMsg(e, "Could not load your account.")); }
      }
    })();
    return () => { live = false; };
  }, []);

  const cards = stats ? [
    { label: "Total Orders Placed", value: String(stats.total), icon: "box", href: "/account/orders", tone: "from-orange-100 to-cream text-primary" },
    { label: "Running Orders", value: String(stats.running), icon: "truck", href: "/account/orders", tone: "from-emerald-100 to-emerald-50 text-brand" },
    { label: "Cart Items", value: String(count), icon: "cart", href: "/checkout", tone: "from-amber-100 to-amber-50 text-primary-hover" },
    { label: "Wishlist Items", value: String(stats.wishlist), icon: "heart", href: "/account/wishlist", tone: "from-rose-100 to-rose-50 text-danger" },
    { label: "Amount Spent", value: taka(stats.spent), icon: "gift", href: "/account/orders", tone: "from-lime-100 to-lime-50 text-brand" },
    { label: "Opened Tickets", value: String(stats.tickets), icon: "chat", href: "/account/tickets", tone: "from-sky-100 to-sky-50 text-call" },
  ] : [];

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">Hello, {customer?.full_name?.split(" ")[0] ?? "there"}</h1>
        <p className="mt-1 text-muted">Here is your Natural Bazar at a glance.</p>
      </header>
      {error && <ErrorNote>{error}</ErrorNote>}
      {derived && !error && (
        <p className="text-xs text-muted">Dashboard endpoint unavailable, so these numbers were worked out from your orders, wishlist and tickets.</p>
      )}

      {!stats && !error
        ? <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map(n => <Skeleton key={n} className="h-[118px]" />)}</div>
        : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            {cards.map(c => (
              <Link key={c.label} href={c.href}
                onClick={c.label === "Cart Items" && count === 0 ? e => { e.preventDefault(); openCart(); } : undefined}
                className={`group rounded-card-lg border border-line bg-gradient-to-br p-5 shadow-card transition hover:shadow-pop ${c.tone}`}>
                <span className="flex items-start justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/85 shadow-card"><Icon name={c.icon} size={19} /></span>
                  <Icon name="right" size={16} className="opacity-0 transition group-hover:opacity-70" />
                </span>
                <span className="mt-3 block truncate text-[26px] font-extrabold leading-none text-ink">{c.value}</span>
                <span className="mt-1.5 block text-[12.5px] font-semibold text-body">{c.label}</span>
              </Link>
            ))}
          </div>
        )}

      <Panel title="Recent Orders"
        action={<Link href="/account/orders" className="shrink-0 text-xs font-bold tracking-wide text-primary hover:underline">ALL ORDERS →</Link>}>
        {!stats && !error ? <Skeleton className="h-36" />
          : recent.length ? <OrdersTable orders={recent} />
          : (
            <EmptyState title="No Order Found"
              message="Your first order will show up here, with live status all the way to your door."
              action={{ label: "Start Shopping", href: "/collections/offer-zone" }} />
          )}
      </Panel>

      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/track-order" variant="green"><Icon name="box" size={16} /> Track an order</ButtonLink>
        <ButtonLink href="/account/addresses" variant="ghost">Saved addresses</ButtonLink>
        <ButtonLink href="/account/tickets" variant="ghost">Need help?</ButtonLink>
      </div>
    </div>
  );
}
