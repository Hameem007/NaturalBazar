"use client";
/** Part 7 wishlist (§5.11) — with the working add-to-cart the reference
 *  never showed. Tolerates product rows or {product} wrappers. */
import Link from "next/link";
import { useEffect, useState } from "react";
import { AddToCart } from "@/components/cards";
import { ErrorNote, asList, errMsg } from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { PackArt } from "@/components/PackArt";
import { Button, EmptyState, Price, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import type { Product } from "@/lib/types";

export default function WishlistPage() {
  const { addProduct, openCart, toast } = useStore();
  const [items, setItems] = useState<Product[] | null>(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState("");

  useEffect(() => {
    let live = true;
    apiFetch("/me/wishlist")
      .then(d => {
        if (!live) return;
        setItems(asList<Record<string, unknown>>(d, "wishlist")
          .map(x => ((x.product as Product) ?? x) as Product)
          .filter(p => p && p.slug));
      })
      .catch(e => { if (live) { setItems([]); setError(errMsg(e, "Could not load your wishlist.")); } });
    return () => { live = false; };
  }, []);

  async function remove(p: Product) {
    setRemoving(p.slug);
    try {
      await apiFetch(`/me/wishlist/${encodeURIComponent(p.slug)}`, { method: "DELETE" });
      setItems(list => (list ?? []).filter(x => x.slug !== p.slug));
      toast(`Removed ${p.title} from your wishlist.`, "info");
    } catch (e) { setError(errMsg(e, "Could not remove that item.")); }
    finally { setRemoving(""); }
  }

  const inStock = (items ?? []).filter(p => (p.stock_quantity ?? 1) > 0);
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Wishlist</h1>
          <p className="mt-1 text-muted">{items ? `${items.length} saved item${items.length === 1 ? "" : "s"}.` : "Loading…"}</p>
        </div>
        {inStock.length > 1 && (
          <Button type="button" onClick={() => {
            inStock.forEach(p => addProduct(p, 1, { silent: true }));
            toast(`${inStock.length} wishlist items added to your cart.`); openCart();
          }}><Icon name="cart" size={16} /> Add all in stock to cart</Button>
        )}
      </header>
      {error && <ErrorNote>{error}</ErrorNote>}

      {items === null
        ? <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">{[0, 1, 2, 3].map(n => <Skeleton key={n} className="h-72" />)}</div>
        : items.length === 0 ? (
          <div className="rounded-card-lg border border-line bg-white">
            <EmptyState title="Your wishlist is empty"
              message="Tap the heart on any product and it will wait for you here."
              action={{ label: "Continue Shopping", href: "/collections/offer-zone" }} />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {items.map(p => (
              <article key={p.slug} className="card flex h-full flex-col overflow-hidden bg-white transition hover:shadow-pop">
                <div className="relative aspect-square overflow-hidden bg-band">
                  <Link href={`/products/${p.slug}`} aria-label={p.title} className="block h-full">
                    <PackArt title={p.title} category={p.category_slug} slug={p.slug} sizeLabel={p.size_label} imagePath={p.image_path} />
                  </Link>
                  <button type="button" disabled={removing === p.slug} onClick={() => remove(p)}
                    aria-label={`Remove ${p.title} from wishlist`} title="Remove from wishlist"
                    className="absolute right-2 top-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 text-danger shadow-card transition hover:text-ink disabled:opacity-50">
                    <Icon name="heart" size={17} fill />
                  </button>
                </div>
                <div className="flex flex-1 flex-col gap-1.5 p-3">
                  <h2 className="line-clamp-2 min-h-10 text-[15px] font-semibold leading-snug text-ink">
                    <Link href={`/products/${p.slug}`} className="hover:text-primary">{p.title}</Link>
                  </h2>
                  <Price price={p.price} compare={p.compare_at_price} />
                  <div className="mt-auto space-y-2 pt-1.5">
                    <AddToCart product={{ ...p, flags: p.flags ?? [], stock_quantity: p.stock_quantity ?? 1 }} />
                    <button type="button" disabled={removing === p.slug} onClick={() => remove(p)}
                      className="w-full cursor-pointer text-center text-xs font-semibold text-muted hover:text-danger disabled:opacity-50">
                      {removing === p.slug ? "Removing…" : "Remove"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
    </div>
  );
}
