"use client";
/** Part 6 confirmation. Reads the order checkout stashed in sessionStorage,
 *  else refetches it through GET /track/{order_number} so a refresh or a
 *  shared link still works. */
import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  ErrorNote, OrderLines, OrderTimeline, OrderTotals, Panel, StatusBadge, errMsg, type Order,
} from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { ButtonLink, EmptyState, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/format";

export default function OrderConfirmationPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = use(params);
  const number = decodeURIComponent(orderNumber);
  const { isLoggedIn } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("nb_last_order") ?? "null") as Order | null;
      if (saved?.order_number === number) { setOrder(saved); return; }
    } catch { /* fall through to the API */ }
    let live = true;
    apiFetch<Order>(`/track/${encodeURIComponent(number)}`)
      .then(o => { if (live) setOrder(o); })
      .catch(e => { if (live) setError(errMsg(e, "We could not load this order.")); });
    return () => { live = false; };
  }, [number]);

  if (!order && !error) return <div className="wrap section"><Skeleton className="mx-auto h-96 max-w-3xl" /></div>;
  if (!order) return (
    <div className="wrap section">
      <div className="mx-auto max-w-2xl space-y-4">
        <ErrorNote>{error}</ErrorNote>
        <div className="rounded-card-lg border border-line bg-white">
          <EmptyState title="Order not found"
            message={`We could not show ${number}. If you just placed it, keep the number safe and try tracking it in a moment.`}
            action={{ label: "Track Order", href: `/track-order?order=${encodeURIComponent(number)}` }} />
        </div>
      </div>
    </div>
  );

  const s = order.shipping;
  return (
    <div className="bg-checkout">
      <div className="wrap py-8 md:py-12">
        <div className="mx-auto max-w-3xl space-y-5">
          <header className="text-center">
            <span className="mx-auto mb-4 flex h-[72px] w-[72px] items-center justify-center rounded-full bg-success text-white shadow-pop">
              <Icon name="check" size={36} />
            </span>
            <h1 className="text-2xl font-bold text-ink md:text-3xl">Thank you — your order is in!</h1>
            <p className="bn mt-1 text-muted">ধন্যবাদ! আমরা শীঘ্রই ফোনে অর্ডারটি নিশ্চিত করব।</p>
            <p className="mt-4 inline-flex flex-wrap items-center justify-center gap-2.5 rounded-full border border-line bg-white px-4 py-2 text-sm">
              <span className="text-muted">Order number</span>
              <b className="text-[15px] tracking-wide text-ink">{order.order_number}</b>
              <button type="button" className="cursor-pointer text-xs font-bold text-primary hover:underline"
                onClick={async () => {
                  try { await navigator.clipboard.writeText(order.order_number); setCopied(true); } catch { setCopied(false); }
                }}>{copied ? "Copied" : "Copy"}</button>
              <StatusBadge status={order.status} />
            </p>
            {(order.placed_at ?? order.created_at) && (
              <p className="mt-2 text-xs text-muted">Placed {prettyDate(order.placed_at ?? order.created_at)}</p>
            )}
          </header>

          <Panel title="What happens next">
            <OrderTimeline order={order} />
            <p className="mt-4 text-[13px] text-muted">
              We call {s?.phone ? <b className="text-ink">{s.phone}</b> : "you"} to confirm before dispatch.
              Keep the order number — it is all you need to track the parcel.
            </p>
            {order.payment?.redirect_url && (
              <a href={order.payment.redirect_url}
                className="mt-4 flex h-11 items-center justify-center rounded-[7px] bg-brand font-bold text-white hover:bg-brand-2">
                Continue to payment
              </a>
            )}
          </Panel>

          <div className="grid items-start gap-5 md:grid-cols-[1.2fr_1fr]">
            <Panel title="Your Items"><OrderLines items={order.items ?? []} /></Panel>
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

          <div className="flex flex-wrap justify-center gap-3 pb-2">
            <ButtonLink href={`/track-order?order=${encodeURIComponent(order.order_number)}`}>
              <Icon name="box" size={17} /> Track this order
            </ButtonLink>
            {isLoggedIn
              ? <ButtonLink href="/account/orders" variant="green">My orders</ButtonLink>
              : <ButtonLink href="/register" variant="green">Create an account</ButtonLink>}
            <ButtonLink href="/" variant="ghost">Continue shopping</ButtonLink>
          </div>
          <p className="text-center text-xs text-muted">
            Something wrong? <Link href="/page/contact-us" className="font-semibold text-primary hover:underline">Contact us</Link> with your order number.
          </p>
        </div>
      </div>
    </div>
  );
}
