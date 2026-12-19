"use client";
/** Part 5 product page (§5.5-5.6): gallery with thumbs/arrows/dots, buy box
 * with Save %, sibling size chips (Option C — sizes stay separate products,
 * chips link their slugs), qty stepper and the 2x2 action grid. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ProductCard, WishlistButton } from "@/components/cards";
import { Icon } from "@/components/icons";
import { BrandLogo, PackArt } from "@/components/PackArt";
import { Badge, Button, QuantityStepper, SectionHeading } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { flagLabel, saveAmount, taka, taka2 } from "@/lib/format";
import { USE_PHOTOS } from "@/lib/images";
import type { Product } from "@/lib/types";
import { saveText } from "./shared";

export interface StoreContact { whatsapp: string; phone: string; deliveryCharge: number }
const digits = (s: string) => s.replace(/\D/g, "");

const SLIDES = [
  { caption: "Pack shot", cls: "" },
  { caption: "Label detail", cls: "scale-[1.55] translate-y-8" },
  { caption: "Sealed & dated", cls: "scale-[1.4] -translate-y-10" },
  { caption: "In the kitchen", cls: "scale-110 -translate-x-5" },
  { caption: "Family size", cls: "scale-90" },
];

export function Gallery({ product: p }: { product: Product }) {
  const images = (p.gallery?.length ? p.gallery : [p.image_path]).slice(0, 5);
  const [i, setI] = useState(0);
  const go = (n: number) => setI((n + images.length) % images.length);
  const slide = SLIDES[i] ?? SLIDES[0];
  const save = saveText(p.price, p.compare_at_price);
  const art = (n: number, cls = "") => (
    <PackArt title={p.title} category={p.category_slug} slug={`${p.slug}-${n}`}
      sizeLabel={p.size_label} imagePath={images[n]} className={cls} />
  );
  const arrow = "absolute top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-white/95 text-ink shadow-pop transition hover:bg-primary hover:text-white";

  return (
    <div className="flex flex-col-reverse gap-3 md:flex-row">
      {images.length > 1 && (
        <div className="flex gap-2.5 md:w-[76px] md:shrink-0 md:flex-col">
          {images.map((_, n) => (
            <button key={n} type="button" onClick={() => setI(n)} aria-label={`View image ${n + 1}`} aria-current={n === i}
              className={`aspect-square w-16 shrink-0 cursor-pointer overflow-hidden rounded-card border-2 transition md:w-full ${n === i ? "border-primary" : "border-line hover:border-primary/50"}`}>
              {art(n, USE_PHOTOS ? "" : SLIDES[n]?.cls)}
            </button>
          ))}
        </div>
      )}
      <div className="card relative min-w-0 flex-1 overflow-hidden">
        <div key={i} className="nb-fade aspect-square">{art(i, USE_PHOTOS ? "" : slide.cls)}</div>
        {p.flags.includes("pre_order") && <span className="absolute left-3 top-3 z-10"><Badge>PRE ORDER</Badge></span>}
        {save && (
          <span className="absolute right-3 top-3 z-10 flex h-14 w-14 rotate-[8deg] flex-col items-center justify-center rounded-full bg-danger text-center text-[11px] font-extrabold leading-tight text-white shadow-pop">
            {save.replace("Save ", "")}<span className="text-[8.5px]">OFF</span>
          </span>
        )}
        {p.stock_quantity <= 0 && (
          <span className="absolute inset-x-0 bottom-12 z-10 mx-auto w-fit rounded-full bg-ink/85 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white">Stock Out</span>
        )}
        {!USE_PHOTOS && <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-muted">{slide.caption}</span>}
        {images.length > 1 && (<>
          <button type="button" aria-label="Previous image" onClick={() => go(i - 1)} className={`${arrow} left-3`}><Icon name="left" size={19} /></button>
          <button type="button" aria-label="Next image" onClick={() => go(i + 1)} className={`${arrow} right-3`}><Icon name="right" size={19} /></button>
          <span className="absolute bottom-3.5 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, n) => (
              <button key={n} type="button" aria-label={`Image ${n + 1}`} onClick={() => setI(n)}
                className={`h-2 cursor-pointer rounded-full transition-all ${n === i ? "w-6 bg-primary" : "w-2 bg-ink/25 hover:bg-ink/45"}`} />
            ))}
          </span>
        </>)}
      </div>
    </div>
  );
}

export function BuyBox({ product: p, siblings, contact }: { product: Product; siblings: Product[]; contact: StoreContact }) {
  const { addProduct, qtyOf } = useStore();
  const router = useRouter();
  const [qty, setQty] = useState(1);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);

  const out = p.stock_quantity <= 0;
  const preOrder = p.flags.includes("pre_order");
  const save = saveText(p.price, p.compare_at_price);
  const inCart = qtyOf("product", p.slug);
  // API may or may not include the product itself among its siblings.
  const sizes = [...new Map([...siblings, p].map(s => [s.slug, s])).values()]
    .sort((a, b) => (a.size_sort_order !== undefined && b.size_sort_order !== undefined
      ? a.size_sort_order - b.size_sort_order : a.price - b.price));

  const waText = [
    `Assalamu alaikum, I would like to order:`, ``,
    `Product: ${p.title}`, `SKU: ${p.sku}`, `Price: ${taka2(p.price)}`,
    `Quantity: ${qty}`, `${origin}/products/${p.slug}`,
  ].join("\n");
  const action = "h-12 w-full text-[14.5px]";
  const linkCls = "inline-flex h-12 w-full items-center justify-center gap-2 rounded-[7px] text-[14.5px] font-semibold text-white transition";

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5">
        {p.flags.slice(0, 3).map(f => (
          <Badge key={f} tone={f === "pre_order" ? "danger" : f === "free_delivery" ? "save" : "primary"}>{flagLabel(f)}</Badge>
        ))}
        <WishlistButton slug={p.slug} className="ml-auto border border-line" />
      </div>
      <h1 className="mt-3 text-[26px] font-extrabold leading-tight text-ink md:text-[32px]">{p.title}</h1>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-[32px] font-extrabold leading-none text-primary">{taka2(p.price)}</span>
        {!!p.compare_at_price && p.compare_at_price > p.price && (<>
          <span className="text-lg text-muted line-through">{taka2(p.compare_at_price)}</span>
          <Badge tone="save" className="px-3 py-1 text-[13px]">{save}</Badge>
          <span className="text-[13px] font-semibold text-success">You save {taka2(saveAmount(p.price, p.compare_at_price))}</span>
        </>)}
      </div>

      {preOrder && !out && (
        <p className="mt-4 flex gap-2.5 rounded-card border border-primary/30 bg-cream px-4 py-3 text-[13.5px] text-body">
          <Icon name="box" size={18} className="mt-0.5 shrink-0 text-primary" />
          <span><strong className="text-ink">Pre-order:</strong> this batch is made to order.
            Place the order now and we will call to confirm the dispatch date before anything is charged.</span>
        </p>
      )}

      {sizes.length > 1 && (
        <div className="mt-5">
          <p className="micro-label mb-2">Pack Size</p>
          <div className="flex flex-wrap gap-2">
            {sizes.map(s => s.slug === p.slug ? (
              <span key={s.slug} aria-current="true"
                className="rounded-[7px] border-2 border-primary bg-cream px-3.5 py-2 text-center leading-tight">
                <span className="block text-sm font-extrabold text-ink">{s.size_label ?? s.title}</span>
                <span className="block text-xs font-bold text-primary">{taka(s.price)}</span>
              </span>
            ) : (
              <Link key={s.slug} href={`/products/${s.slug}`}
                className={`rounded-[7px] border border-line bg-white px-3.5 py-2 text-center leading-tight transition hover:border-primary ${s.stock_quantity <= 0 ? "opacity-55" : ""}`}>
                <span className={`block text-sm font-bold text-ink ${s.stock_quantity <= 0 ? "line-through" : ""}`}>{s.size_label ?? s.title}</span>
                <span className="block text-xs font-semibold text-muted">{s.stock_quantity <= 0 ? "Stock Out" : taka(s.price)}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {!out && (
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <QuantityStepper boxed value={qty} min={1} max={Math.min(99, p.stock_quantity)} onChange={setQty} className="w-36" />
          <span className="flex items-center gap-1.5 text-[13px] font-semibold text-success">
            <Icon name="check" size={15} /> {preOrder ? "Pre-order open" : p.stock_quantity <= 5 ? `Only ${p.stock_quantity} left` : "In stock"}
          </span>
          {inCart > 0 && <span className="text-[13px] text-muted">{inCart} already in your cart</span>}
        </div>
      )}

      <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {out ? (
          <span className="flex h-12 items-center justify-center gap-2 rounded-[7px] bg-input text-[14.5px] font-extrabold uppercase tracking-wide text-muted sm:col-span-2">
            Stock Out — back soon
          </span>
        ) : (<>
          <Button className={action} onClick={() => addProduct(p, qty, { open: true })}>
            <Icon name="cart" size={18} /> Add To Cart
          </Button>
          <Button variant="green" className={action}
            onClick={() => { addProduct(p, qty, { silent: true }); router.push("/checkout"); }}>
            <Icon name="truck" size={18} /> Buy Now
          </Button>
        </>)}
        <a href={`https://wa.me/${digits(contact.whatsapp)}?text=${encodeURIComponent(waText)}`}
          target="_blank" rel="noopener noreferrer" className={`${linkCls} bg-whatsapp hover:brightness-95`}>
          <Icon name="chat" size={18} /> Order on WhatsApp
        </a>
        <a href={`tel:+${digits(contact.phone)}`} className={`${linkCls} bg-call hover:brightness-110`}>
          <Icon name="phone" size={18} /> Call for Order
        </a>
      </div>
      {out && <p className="mt-2.5 text-[13px] text-muted">Message us on WhatsApp and we will tell you the moment the next batch lands.</p>}

      {p.brand_slug && (
        <Link href={`/brand/${p.brand_slug}`}
          className="mt-6 inline-flex items-center gap-4 rounded-card border border-line py-2.5 pl-3 pr-5 transition hover:border-primary/50 hover:shadow-card">
          <BrandLogo name={p.brand_name ?? p.brand_slug} slug={p.brand_slug} />
          <span className="text-[13px] leading-snug text-muted">Brand<br />
            <strong className="text-sm text-ink">{p.brand_name ?? p.brand_slug}</strong><br />
            <span className="font-bold text-primary">More from this brand →</span></span>
        </Link>
      )}

      <ul className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-5 text-center text-[12px] font-medium leading-tight text-muted">
        {([["truck", `Flat ${taka(contact.deliveryCharge)} delivery`], ["box", "Cash on delivery"], ["shield", "Checked before packing"]] as const).map(([icon, label]) => (
          <li key={label} className="flex flex-col items-center gap-1.5"><Icon name={icon} size={20} className="text-brand" />{label}</li>
        ))}
      </ul>
    </div>
  );
}

export function FrequentlyBought({ products }: { products: Product[] }) {
  const { addProduct, openCart, toast } = useStore();
  if (!products.length) return null;
  const available = products.filter(p => p.stock_quantity > 0);
  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <SectionHeading title="Frequently Bought Together" />
        {available.length > 1 && (
          <Button variant="outline" onClick={() => {
            available.forEach(p => addProduct(p, 1, { silent: true }));
            toast(`Added ${available.length} items to your cart`); openCart();
          }}>
            <Icon name="cart" size={16} /> Add all {available.length} · {taka(available.reduce((n, p) => n + p.price, 0))}
          </Button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {products.slice(0, 4).map(p => <ProductCard key={p.slug} product={p} />)}
      </div>
    </section>
  );
}
