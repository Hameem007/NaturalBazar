"use client";
/**
 * Part 6 cart drawer (§5.8): no cart page — right slide-in, line steppers,
 * "You May Also Like" upsell rail, total + CHECKOUT. No coupon or delivery
 * charge here; both belong to checkout. Same export + useStore() cartOpen
 * contract as the basic shell drawer it replaces.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/context/StoreContext";
import { getProductsPage } from "@/lib/api";
import { taka } from "@/lib/format";
import type { Product } from "@/lib/types";
import { UpsellCard } from "../cards";
import { Icon } from "../icons";
import { PackArt } from "../PackArt";
import { EmptyState, QuantityStepper, Skeleton } from "../ui";

export function CartDrawer() {
  const { cart, total, count, cartOpen, setCartOpen, setQty, removeItem } = useStore();
  const [pool, setPool] = useState<Product[] | null>(null);
  const rail = useRef<HTMLDivElement>(null);

  // Load the upsell pool the first time the drawer opens (seed fallback inside
  // getProductsPage, so this also works with the backend down).
  useEffect(() => {
    if (!cartOpen || pool) return;
    let live = true;
    getProductsPage(0, 24)
      .then(d => { if (live) setPool(d.items ?? []); })
      .catch(() => { if (live) setPool([]); });
    return () => { live = false; };
  }, [cartOpen, pool]);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setCartOpen(false); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [cartOpen, setCartOpen]);

  if (!cartOpen) return null;
  const inCart = new Set(cart.filter(i => i.type === "product").map(i => i.slug));
  const upsell = (pool ?? []).filter(p => !inCart.has(p.slug) && p.stock_quantity > 0).slice(0, 10);
  const scrollRail = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * 340, behavior: "smooth" });

  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label="Shopping cart">
      <button aria-label="Close cart" className="nb-fade absolute inset-0 cursor-pointer bg-ink/45" onClick={() => setCartOpen(false)} />
      <aside className="absolute right-0 top-0 flex h-full w-[min(440px,94vw)] flex-col bg-white shadow-drawer">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="micro-label flex items-center gap-2">
            <Icon name="cart" size={18} className="text-primary" /> Shopping Cart
            {count > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-white">{count}</span>}
          </h2>
          <button type="button" aria-label="Close" className="flex cursor-pointer items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink"
            onClick={() => setCartOpen(false)}>Close <Icon name="x" size={18} /></button>
        </header>

        {cart.length === 0 ? (
          <div className="flex-1 overflow-y-auto">
            <EmptyState title="No items in your cart!"
              message="Add some honey, dates or spices and they will show up here."
              action={{ label: "Start Shopping", href: "/collections/offer-zone" }} />
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto">
              <ul className="divide-y divide-line px-5">
                {cart.map(i => (
                  <li key={`${i.type}-${i.slug}`} className="flex gap-3 py-4">
                    <Link href={i.type === "combo" ? `/combo/${i.slug}` : `/products/${i.slug}`}
                      onClick={() => setCartOpen(false)} aria-label={i.title}
                      className="h-[72px] w-[72px] shrink-0 overflow-hidden rounded-lg bg-band">
                      <PackArt title={i.title} category={i.type === "combo" ? "combo" : i.category_slug} slug={i.slug} imagePath={i.image_path} />
                    </Link>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-start justify-between gap-2">
                        <Link href={i.type === "combo" ? `/combo/${i.slug}` : `/products/${i.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="line-clamp-2 text-[13.5px] font-semibold leading-snug text-ink hover:text-primary">{i.title}</Link>
                        <button type="button" aria-label={`Remove ${i.title}`}
                          className="shrink-0 cursor-pointer text-muted transition hover:text-danger"
                          onClick={() => removeItem(i.type, i.slug)}><Icon name="trash" size={17} /></button>
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {i.type === "combo" ? "Combo · " : ""}{taka(i.price)} each
                      </span>
                      <span className="mt-2 flex items-center justify-between gap-2">
                        <QuantityStepper boxed value={i.quantity} className="!h-9" onChange={v => setQty(i.type, i.slug, v)} />
                        <b className="text-[15px] text-primary">{taka(i.price * i.quantity)}</b>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              {(pool === null || upsell.length > 0) && (
                <section className="border-t border-line bg-band px-5 py-4" aria-label="You may also like">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-ink">You May Also Like
                      <span className="mt-1 block h-[3px] w-8 rounded-full bg-primary" /></h3>
                    <span className="flex gap-1.5">
                      {([[-1, "left", "Scroll upsells left"], [1, "right", "Scroll upsells right"]] as const).map(([d, icon, label]) => (
                        <button key={label} type="button" aria-label={label} onClick={() => scrollRail(d)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-muted hover:border-primary hover:text-primary">
                          <Icon name={icon} size={15} />
                        </button>
                      ))}
                    </span>
                  </div>
                  {pool === null
                    ? <div className="flex gap-3">{[0, 1, 2].map(n => <Skeleton key={n} className="h-52 w-40 shrink-0" />)}</div>
                    : (
                      <div ref={rail} className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-1">
                        {upsell.map(p => <div key={p.slug} className="snap-start [&>*]:bg-white"><UpsellCard product={p} /></div>)}
                      </div>
                    )}
                </section>
              )}
            </div>

            <footer className="space-y-3 border-t border-line p-5">
              <p className="flex items-baseline justify-between">
                <span className="text-[15px] font-semibold text-ink">Total</span>
                <b className="text-xl text-primary">{taka(total)}</b>
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted">
                <Icon name="truck" size={15} /> Delivery charge and coupons are applied at checkout.
              </p>
              <Link href="/checkout" onClick={() => setCartOpen(false)}
                className="flex h-12 items-center justify-center rounded-[7px] bg-primary text-[15px] font-bold uppercase tracking-wide text-white transition hover:bg-primary-hover">
                Checkout
              </Link>
              <button type="button" onClick={() => setCartOpen(false)}
                className="w-full cursor-pointer text-center text-[13px] font-semibold text-brand hover:text-primary">
                Continue shopping
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
export default CartDrawer;
