"use client";
/** Part 7 track order (§5.12): order number only, real status timeline.
 *  Accepts /track-order?order=NB-… so confirmation and account links land
 *  with the result already loaded. */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ErrorNote, OrderLines, OrderTimeline, OrderTotals, Panel, StatusBadge, errMsg, type Order,
} from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { Breadcrumb, Button, EmptyState, Skeleton } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/format";

export default function TrackOrderPage() {
  const [number, setNumber] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState("");
  const auto = useRef(false);

  const search = useCallback(async (raw: string) => {
    const n = raw.trim();
    if (!n) { setError("Enter your order number first."); return; }
    setBusy(true); setError(""); setOrder(null); setSearched(n);
    try {
      const o = await apiFetch<Order>(`/track/${encodeURIComponent(n)}`);
      if (!o?.order_number) throw new Error("No order found with that number");
      setOrder(o);
    } catch (e) {
      setError(errMsg(e, "Order lookup failed. Please make sure the backend is running."));
    } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    if (auto.current) return;
    auto.current = true;
    const q = new URLSearchParams(window.location.search).get("order")
      ?? new URLSearchParams(window.location.search).get("order_number");
    if (q) { setNumber(q); search(q); }
  }, [search]);

  const notFound = !!error && /not found|no order/i.test(error);
  return (
    <div className="bg-checkout">
      <div className="wrap py-8 md:py-12">
        <Breadcrumb items={[{ label: "Track Order" }]} />
        <header className="mx-auto mb-6 mt-4 max-w-2xl text-center">
          <p className="micro-label !text-primary">Live Order Tracking</p>
          <h1 className="mt-2 text-2xl font-bold text-ink md:text-3xl">Where is my parcel?</h1>
          <span className="mx-auto mt-2.5 block h-[3px] w-14 rounded-full bg-primary" />
          <p className="mt-3 text-muted">Type the order number from your confirmation — no account or phone number needed.</p>
        </header>

        <form className="mx-auto flex max-w-2xl gap-2 rounded-card-lg border border-line bg-white p-3 shadow-card"
          onSubmit={e => { e.preventDefault(); search(number); }}>
          <span className="relative min-w-0 flex-1">
            <Icon name="box" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !border-0 pl-10 uppercase !ring-0" aria-label="Order number"
              placeholder="Enter Order Number, e.g. NB-20261218-123456" autoComplete="off"
              value={number} onChange={e => setNumber(e.target.value)} />
          </span>
          <Button type="submit" disabled={busy} className="shrink-0 px-6">
            {busy ? "Searching…" : <><Icon name="search" size={17} /> Search</>}
          </Button>
        </form>

        <div className="mx-auto mt-6 max-w-3xl space-y-5">
          {busy && <Skeleton className="h-64" />}
          {!busy && error && !notFound && <ErrorNote>{error}</ErrorNote>}
          {!busy && notFound && (
            <div className="rounded-card-lg border border-line bg-white">
              <EmptyState title="Order Not Found"
                message={`Nothing matches “${searched}”. Check the number on your confirmation page or SMS — it starts with NB- and has no spaces.`} />
            </div>
          )}
          {order && (
            <>
              <Panel title={`Order ${order.order_number}`} action={<StatusBadge status={order.status} />}>
                <OrderTimeline order={order} />
                <div className="mt-5 flex flex-wrap gap-x-6 gap-y-1.5 border-t border-line pt-4 text-[13px] text-muted">
                  {(order.placed_at ?? order.created_at) && <span>Placed <b className="text-ink">{prettyDate(order.placed_at ?? order.created_at)}</b></span>}
                  {order.shipping?.district && (
                    <span>Delivering to <b className="text-ink">{[order.shipping.thana, order.shipping.district].filter(Boolean).join(", ")}</b></span>
                  )}
                </div>
              </Panel>
              <div className="grid items-start gap-5 md:grid-cols-[1.2fr_1fr]">
                <Panel title="Items"><OrderLines items={order.items ?? []} /></Panel>
                <Panel title="Payment"><OrderTotals order={order} /></Panel>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
