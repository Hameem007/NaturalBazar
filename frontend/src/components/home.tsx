"use client";
/** Homepage interactive pieces (Part 3): hero carousel, scroll rails, Just For You load-more. */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getProductsPage } from "@/lib/api";
import type { Banner, Product } from "@/lib/types";
import { ProductCard } from "./cards";
import { Icon } from "./icons";
import { PackArt } from "./PackArt";

export function Rail({ children, className = "rail" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (d: number) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.85, behavior: "smooth" });
  const btn = "absolute top-1/2 z-20 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink shadow-pop transition hover:bg-primary hover:text-white md:flex";
  return (
    <div className="group/rail relative">
      <button aria-label="Scroll left" onClick={() => scroll(-1)} className={`${btn} -left-3 opacity-0 group-hover/rail:opacity-100`}><Icon name="left" size={18} /></button>
      <div ref={ref} className={className}>{children}</div>
      <button aria-label="Scroll right" onClick={() => scroll(1)} className={`${btn} -right-3 opacity-0 group-hover/rail:opacity-100`}><Icon name="right" size={18} /></button>
    </div>
  );
}

const SLIDE_COPY: Record<string, { cat: string; en: string; sub: string; cta: string; from: string; to: string }> = {
  honey: { cat: "honey", en: "Raw honey, straight from the hive", sub: "Sundarban, black seed and lychee-flower honey — unheated, sealed at source.", cta: "Shop Honey", from: "#92400E", to: "#D97706" },
  "oil-ghee": { cat: "oil-ghee", en: "Cold-pressed oils & pure ghee", sub: "Wood-pressed mustard oil with the smell of the village mill.", cta: "Shop Oil & Ghee", from: "#0B2E24", to: "#166534" },
  dates: { cat: "dates", en: "Premium dates, newly arrived", sub: "Ajwa, Medjool and Mabroom — graded, cleaned and packed fresh.", cta: "Shop Dates", from: "#451A03", to: "#92400E" },
  gurr: { cat: "gurr", en: "Winter gurr pre-order is open", sub: "Date-palm gurr made in small batches. Reserve yours before the season ends.", cta: "Pre-Order Gurr", from: "#7C2D12", to: "#EA580C" },
  spices: { cat: "spices", en: "Spices ground in small batches", sub: "Whole and ground spices, packed while the aroma is still loud.", cta: "Shop Spices", from: "#7F1D1D", to: "#C2410C" },
};
const slideCopy = (b: Banner) => SLIDE_COPY[(b.link_url ?? "").split("/").pop() ?? ""] ?? SLIDE_COPY.honey;

export function Hero({ slides, side }: { slides: Banner[]; side?: Banner }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (slides.length < 2) return;
    const t = setInterval(() => setI(v => (v + 1) % slides.length), 5000);
    return () => clearInterval(t);
  }, [slides.length]);
  const b = slides[i] ?? slides[0];
  if (!b) return null;
  const c = slideCopy(b);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <section aria-label="Featured offers" className="relative min-h-[280px] overflow-hidden rounded-card-lg text-white sm:min-h-[340px]"
        style={{ background: `linear-gradient(115deg, ${c.from}, ${c.to})` }}>
        <div key={i} className="nb-fade grid h-full sm:grid-cols-[1.15fr_.85fr]">
          <div className="flex flex-col justify-center gap-3 p-7 md:p-10">
            <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest">Natural Bazar</span>
            {b.title_bn && <p lang="bn" className="bn text-[30px] font-bold leading-tight md:text-[40px]">{b.title_bn}</p>}
            <h1 className="text-lg font-bold md:text-xl">{c.en}</h1>
            <p className="max-w-md text-sm text-white/85">{c.sub}</p>
            <Link href={b.link_url ?? "/"} className="mt-2 w-fit rounded-[7px] bg-primary px-6 py-3 text-sm font-bold text-white shadow-pop transition hover:bg-primary-hover">{c.cta} →</Link>
          </div>
          <div className="relative hidden items-center justify-center sm:flex">
            <span className="h-[86%] aspect-square overflow-hidden rounded-full border-4 border-white/25 shadow-pop">
              <PackArt title={c.en.split(",")[0]} category={c.cat} slug={`hero-${c.cat}`} />
            </span>
          </div>
        </div>
        <div className="absolute bottom-4 left-7 flex gap-1.5 md:left-10">
          {slides.map((s, n) => (
            <button key={n} aria-label={`Slide ${n + 1}`} onClick={() => setI(n)}
              className={`h-2 cursor-pointer rounded-full transition-all ${n === i ? "w-7 bg-white" : "w-2 bg-white/45 hover:bg-white/80"}`} />
          ))}
        </div>
        <div className="absolute bottom-3 right-4 hidden gap-1.5 sm:flex">
          {[-1, 1].map(d => (
            <button key={d} aria-label={d < 0 ? "Previous slide" : "Next slide"}
              onClick={() => setI(v => (v + d + slides.length) % slides.length)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/30">
              <Icon name={d < 0 ? "left" : "right"} size={15} /></button>
          ))}
        </div>
      </section>

      <Link href={side?.link_url ?? "/collections/gurr"}
        className="group relative flex min-h-[160px] overflow-hidden rounded-card-lg bg-brand text-white lg:min-h-0">
        <div className="z-10 flex flex-col justify-center gap-2 p-6">
          <span className="w-fit rounded-full bg-combo px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-ink">Pre-Order</span>
          <p lang="bn" className="bn text-2xl font-bold leading-tight">{side?.title_bn ?? "গুড় প্রি-অর্ডার"}</p>
          <p className="text-[13px] text-white/80">This season&apos;s date-palm gurr, reserved for you before it sells out.</p>
          <span className="mt-1 text-xs font-extrabold uppercase tracking-wide text-combo group-hover:underline">Reserve yours →</span>
        </div>
        <span className="absolute -bottom-8 -right-8 h-40 w-40 overflow-hidden rounded-full opacity-90">
          <PackArt title="Date Palm Gurr" category="gurr" slug="hero-side" />
        </span>
      </Link>
    </div>
  );
}

export function JustForYou({ initial, total }: { initial: Product[]; total: number }) {
  const [items, setItems] = useState(initial);
  const [busy, setBusy] = useState(false);
  const more = async () => {
    setBusy(true);
    try {
      const next = await getProductsPage(items.length, 10);
      setItems(cur => [...cur, ...next.items.filter(p => !cur.some(c => c.slug === p.slug))]);
    } finally { setBusy(false); }
  };
  return (<>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-5">
      {items.map(p => <ProductCard key={p.slug} product={p} />)}
    </div>
    <div className="mt-8 flex flex-col items-center gap-3">
      {items.length < total && (
        <button onClick={more} disabled={busy}
          className="cursor-pointer rounded-[7px] border-2 border-primary px-10 py-3 text-sm font-extrabold tracking-widest text-primary transition hover:bg-primary hover:text-white disabled:opacity-50">
          {busy ? "LOADING…" : "LOAD MORE"}
        </button>
      )}
      <Link href="/collections/offer-zone" className="text-xs font-bold tracking-widest text-muted hover:text-primary">VIEW ALL PRODUCTS →</Link>
    </div>
  </>);
}
