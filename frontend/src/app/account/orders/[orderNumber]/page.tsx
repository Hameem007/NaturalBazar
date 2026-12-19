"use client";
/** Part 7 order detail: timeline, items, payment, address, reorder.
 *  GET /me/orders/{n} when the backend has it, else the account list,
 *  else public tracking — the contract only promises the list + track. */
import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  ErrorNote, OrderLines, OrderTimeline, OrderTotals, Panel, StatusBadge, asList, errMsg, type Order,
} from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { Button, ButtonLink, EmptyState, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/format";

export default function OrderDetailPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = use(params);
  const number = decodeURIComponent(orderNumber);
  const { addItem, openCart, toast } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const tries: (() => Promise<Order | null>)[] = [
        () => apiFetch<Order>(`/me/orders/${encodeURIComponent(number)}`),
        async () => asList<Order>(await apiFetch("/me/orders"), "orders").find(o => o.order_number === number) ?? null,
        () => apiFetch<Order>(`/track/${encodeURIComponent(number)}`),
      ];
      let last: unknown = null;
      for (const t of tries) {
        try { const o = await t(); if (o?.order_number) { if (live) setOrder(o); return; } }
        catch (e) { last = e; }
      }
      if (live) setError(errMsg(last, "We could not load this order."));
    })();
    return () => { live = false; };
  }, [number]);

  if (!order && !error) return <Skeleton className="h-96" />;
  if (!order) return (
    <div className="space-y-4">
      <ErrorNote>{error}</ErrorNote>
      <div className="rounded-card-lg border border-line bg-white">
        <EmptyState title="Order not found" message={`${number} is not on this account.`}
          action={{ label: "Back to My Orders", href: "/account/orders" }} />
      </div>
    </div>
  );

  const s = order.shipping;
  const reorderable = (order.items ?? []).filter(i => i.slug);
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/account/orders" className="text-[13px] font-semibold text-primary hover:underline">← My Orders</Link>
          <h1 className="mt-1 text-2xl font-bold text-ink">{order.order_number}</h1>
          {(order.placed_at ?? order.created_at) && (
            <p className="mt-1 text-muted">Placed {prettyDate(order.placed_at ?? order.created_at)}</p>
          )}
        </div>
        <StatusBadge status={order.status} />
      </header>

      <Panel title="Status"><OrderTimeline order={order} /></Panel>
      <div className="grid items-start gap-5 md:grid-cols-[1.2fr_1fr]">
        <Panel title="Items"><OrderLines items={order.items ?? []} /></Panel>
        <div className="space-y-5">
          <Panel title="Payment"><OrderTotals order={order} /></Panel>
          {s && (
            <Panel title="Deliver To">
              <address className="space-y-1 text-sm not-italic">
                {s.full_name && <p className="font-bold text-ink">{s.full_name}</p>}
                {s.phone && <p>{s.phone}</p>}
                {s.email && <p className="text-muted">{s.email}</p>}
                {s.address && <p>{s.address}</p>}
                <p className="text-muted">{[s.thana, s.district].filter(Boolean).join(", ")}</p>
              </address>
              {order.notes && <p className="mt-3 border-t border-line pt-3 text-[13px] text-muted">Note: {order.notes}</p>}
            </Panel>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {reorderable.length > 0 && (
          <Button type="button" onClick={() => {
            reorderable.forEach(i => addItem({
              type: i.type === "combo" ? "combo" : "product", slug: i.slug!, title: i.title,
              price: i.unit_price ?? i.price ?? 0, image_path: i.image_path ?? null,
              category_slug: i.category_slug ?? null,
            }, i.quantity, { silent: true }));
            toast("Order items added to your cart — prices are rechecked at checkout.");
            openCart();
          }}><Icon name="cart" size={16} /> Order again</Button>
        )}
        <ButtonLink href={`/track-order?order=${encodeURIComponent(order.order_number)}`} variant="green">Track parcel</ButtonLink>
        <ButtonLink href={`/account/tickets?order=${encodeURIComponent(order.order_number)}`} variant="ghost">Get help with this order</ButtonLink>
      </div>
    </div>
  );
}
