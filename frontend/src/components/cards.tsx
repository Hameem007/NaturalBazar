"use client";
/** Card spec architecture §4: outlined Add → in-place orange stepper, badge stack, Stock Out. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import { flagLabel, saveAmount, savePercent, taka } from "@/lib/format";
import type { CatalogItem, Combo, Product } from "@/lib/types";
import { Icon } from "./icons";
import { PackArt } from "./PackArt";
import { Badge, Price, QuantityStepper } from "./ui";

export function WishlistButton({ slug, className = "" }: { slug: string; className?: string }) {
  const { isLoggedIn, toast } = useStore();
  const router = useRouter();
  const [on, setOn] = useState(false);
  return (
    <button type="button" aria-label="Add to wishlist" title="Add to wishlist"
      className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/95 shadow-card transition hover:text-danger ${on ? "text-danger" : "text-muted"} ${className}`}
      onClick={async e => {
        e.preventDefault();
        if (!isLoggedIn) { toast("Please sign in to use your wishlist.", "info"); router.push("/login"); return; }
        try {
          if (on) await apiFetch(`/me/wishlist/${slug}`, { method: "DELETE" });
          else await apiFetch("/me/wishlist", { method: "POST", body: { slug, product_slug: slug } });
          setOn(!on); toast(on ? "Removed from wishlist" : "Added to wishlist");
        } catch (err) { toast(err instanceof Error ? err.message : "Wishlist update failed", "error"); }
      }}>
      <Icon name="heart" size={17} fill={on} />
    </button>
  );
}

function BadgeStack({ flags, price, compare }: { flags: string[]; price: number; compare?: number | null }) {
  const save = saveAmount(price, compare);
  const main = flags.find(f => f === "pre_order") ?? flags[0];
  return (
    <span className="absolute left-2 top-2 z-10 flex max-w-[calc(100%-3rem)] flex-wrap gap-1">
      {main && <Badge className="max-w-full truncate">{flagLabel(main)}</Badge>}
      {save > 0 && <Badge tone="save">Save {taka(save)}</Badge>}
    </span>
  );
}

/** The core interaction, reused by catalog/PDP/drawer: Add, stepper, or Stock Out. */
export function AddToCart({ product, className = "" }: { product: Product; className?: string }) {
  const { qtyOf, addProduct, setQty } = useStore();
  const qty = qtyOf("product", product.slug);
  if (product.stock_quantity <= 0)
    return <Link href={`/products/${product.slug}`} className={`flex h-[42px] items-center justify-center rounded-[7px] bg-input text-sm font-bold text-muted ${className}`}>Stock Out</Link>;
  if (qty > 0)
    return <QuantityStepper value={qty} max={product.stock_quantity} className={`w-full ${className}`}
      onChange={v => setQty("product", product.slug, v)} />;
  return (
    <button type="button" onClick={() => addProduct(product)}
      className={`flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[7px] border border-primary bg-white text-sm font-semibold text-primary transition hover:bg-primary hover:text-white ${className}`}>
      <Icon name="cart" size={17} /> Add To Cart
    </button>
  );
}

export function ProductCard({ product: p }: { product: Product }) {
  return (
    <article className="card group flex h-full flex-col overflow-hidden transition hover:shadow-pop">
      <div className="relative aspect-square overflow-hidden bg-band">
        <BadgeStack flags={p.flags} price={p.price} compare={p.compare_at_price} />
        <WishlistButton slug={p.slug} className="absolute right-2 top-2 z-10" />
        <Link href={`/products/${p.slug}`} aria-label={p.title} className="block h-full transition duration-300 group-hover:scale-[1.03]">
          <PackArt title={p.title} category={p.category_slug} slug={p.slug} sizeLabel={p.size_label} imagePath={p.image_path} />
        </Link>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h3 className="line-clamp-2 min-h-10 text-[15.5px] font-semibold leading-snug text-ink">
          <Link href={`/products/${p.slug}`} className="hover:text-primary">{p.title}</Link>
        </h3>
        <Price price={p.price} compare={p.compare_at_price} />
        <div className="mt-auto pt-1.5"><AddToCart product={p} /></div>
      </div>
    </article>
  );
}

export function ComboCard({ combo: c }: { combo: Combo }) {
  const save = saveAmount(c.price, c.compare_at_price);
  return (
    <article className="card group flex h-full flex-col overflow-hidden transition hover:shadow-pop">
      <div className="relative aspect-square overflow-hidden">
        <span className="absolute left-2 top-2 z-10 flex flex-wrap gap-1">
          <Badge>Combo Offer</Badge>{save > 0 && <Badge tone="save">Save {taka(save)}</Badge>}
        </span>
        <Link href={`/combo/${c.slug}`} aria-label={c.title} className="block h-full transition duration-300 group-hover:scale-[1.03]">
          <PackArt title={c.title} category="combo" slug={c.slug} imagePath={c.image_path} />
        </Link>
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <Badge tone="combo" className="self-start">COMBO</Badge>
        <h3 className="line-clamp-2 min-h-10 text-[14.5px] font-bold uppercase leading-snug text-ink">
          <Link href={`/combo/${c.slug}`} className="hover:text-primary">{c.title}</Link>
        </h3>
        <Price price={c.price} compare={c.compare_at_price} format="detail" />
        <Link href={`/combo/${c.slug}`}
          className="mt-auto flex h-[42px] items-center justify-center rounded-[7px] bg-brand text-sm font-semibold text-white transition hover:bg-brand-2">
          View Details
        </Link>
      </div>
    </article>
  );
}

export const CatalogCard = ({ item }: { item: CatalogItem }) =>
  item.type === "combo" ? <ComboCard combo={item} /> : <ProductCard product={item} />;

export function TopSellingCard({ product: p }: { product: Product }) {
  const { addProduct } = useStore();
  const router = useRouter();
  const pct = savePercent(p.price, p.compare_at_price);
  return (
    <article className="card flex h-full gap-3 overflow-hidden p-3 transition hover:shadow-pop">
      <div className="relative w-[42%] shrink-0 self-center overflow-hidden rounded-lg">
        <Link href={`/products/${p.slug}`} aria-label={p.title} className="block aspect-square">
          <PackArt title={p.title} category={p.category_slug} slug={p.slug} sizeLabel={p.size_label} imagePath={p.image_path} />
        </Link>
        {pct > 0 && (
          <span className="absolute -left-1 -top-1 flex h-12 w-12 rotate-[-8deg] flex-col items-center justify-center rounded-full bg-danger text-center text-[10px] font-extrabold leading-none text-white shadow-pop">
            {pct}%<span className="text-[8px]">OFF</span>
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 py-1">
        {saveAmount(p.price, p.compare_at_price) > 0 && <Badge tone="save" className="self-start">Save {taka(saveAmount(p.price, p.compare_at_price))}</Badge>}
        <h3 className="line-clamp-2 text-[15.5px] font-semibold leading-snug text-ink">
          <Link href={`/products/${p.slug}`} className="hover:text-primary">{p.title}</Link>
        </h3>
        <Price price={p.price} compare={p.compare_at_price} />
        <div className="mt-auto space-y-2 pt-1">
          <AddToCart product={p} />
          {p.stock_quantity > 0 && (
            <button type="button"
              onClick={() => { addProduct(p, 1, { silent: true }); router.push("/checkout"); }}
              className="h-[42px] w-full cursor-pointer rounded-[7px] bg-brand text-sm font-semibold text-white hover:bg-brand-2">
              Buy Now
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

/** Cart-drawer upsell mini card (Part 6). */
export function UpsellCard({ product: p }: { product: Product }) {
  const { addProduct, qtyOf } = useStore();
  return (
    <div className="flex w-40 shrink-0 flex-col gap-1 rounded-card border border-line p-2">
      <Link href={`/products/${p.slug}`} className="block aspect-square overflow-hidden rounded-md">
        <PackArt title={p.title} category={p.category_slug} slug={p.slug} sizeLabel={p.size_label} imagePath={p.image_path} />
      </Link>
      <p className="line-clamp-2 min-h-8 text-xs font-semibold text-ink">{p.title}</p>
      <div className="flex items-center justify-between">
        <span className="text-sm font-extrabold text-primary">{taka(p.price)}</span>
        <button type="button" disabled={p.stock_quantity <= 0} onClick={() => addProduct(p)}
          className="cursor-pointer rounded-md bg-primary px-2.5 py-1 text-xs font-bold text-white disabled:bg-input disabled:text-muted">
          {p.stock_quantity <= 0 ? "Stock Out" : qtyOf("product", p.slug) ? "Add +" : "Add"}
        </button>
      </div>
    </div>
  );
}
