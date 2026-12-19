"use client";
/** Part 7 orders list (§5.11) with a status filter. */
import { useEffect, useMemo, useState } from "react";
import { ErrorNote, OrdersTable, Panel, asList, errMsg, statusLabel, type Order } from "@/components/checkout/shared";
import { EmptyState, Skeleton } from "@/components/ui";
import { apiFetch } from "@/lib/api";

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let live = true;
    apiFetch("/me/orders")
      .then(d => { if (live) setOrders(asList<Order>(d, "orders")); })
      .catch(e => { if (live) { setOrders([]); setError(errMsg(e, "Could not load your orders.")); } });
    return () => { live = false; };
  }, []);

  const statuses = useMemo(() => [...new Set((orders ?? []).map(o => o.status).filter(Boolean))], [orders]);
  const shown = (orders ?? []).filter(o => filter === "all" || o.status === filter);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-ink">My Orders</h1>
        <p className="mt-1 text-muted">{orders ? `${orders.length} order${orders.length === 1 ? "" : "s"} on this account.` : "Loading…"}</p>
      </header>
      {error && <ErrorNote>{error}</ErrorNote>}
      <Panel title="All Orders">
        {statuses.length > 1 && (
          <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {["all", ...statuses].map(s => (
              <button key={s} type="button" onClick={() => setFilter(s)} aria-pressed={filter === s}
                className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-[12.5px] font-bold transition ${
                  filter === s ? "border-primary bg-primary text-white" : "border-line bg-white text-body hover:border-primary hover:text-primary"}`}>
                {s === "all" ? "All" : statusLabel(s)}
              </button>
            ))}
          </div>
        )}
        {orders === null ? <Skeleton className="h-48" />
          : shown.length ? <OrdersTable orders={shown} />
          : (
            <EmptyState title={orders.length ? "No orders with that status" : "No Order Found"}
              message={orders.length ? "Try another status above." : "When you place an order while signed in, it will live here."}
              action={orders.length ? undefined : { label: "Start Shopping", href: "/collections/offer-zone" }} />
          )}
      </Panel>
      <p className="text-xs text-muted">Ordered as a guest? That order is not tied to this account — use Track Order with its number.</p>
    </div>
  );
}
