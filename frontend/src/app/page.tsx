import Link from "next/link";
import { ComboCard, ProductCard, TopSellingCard } from "@/components/cards";
import { Hero, JustForYou, Rail } from "@/components/home";
import { Icon, Stars } from "@/components/icons";
import { BrandLogo, PackArt } from "@/components/PackArt";
import { SectionHeading } from "@/components/ui";
import { getHome } from "@/lib/api";
import type { Product } from "@/lib/types";

/** Homepage, architecture §5.1 exact order. Titles/links come from HomeSection
 *  data (admin-editable in Part 8); layout is the template. */
export default async function HomePage() {
  const home = await getHome();
  const sec = (key: string) => home.sections.find(s => s.key === key);
  const title = (key: string, fallback: string) => sec(key)?.title ?? fallback;
  const heroSlides = home.banners.filter(b => b.placement === "hero").sort((a, b) => a.sort_order - b.sort_order).slice(0, 5);
  const side = home.banners.find(b => b.placement === "hero_side");
  const fullBanner = home.banners.find(b => b.placement === "home_full_width");

  const productRail = (key: string, fallback: string, items: Product[], viewAll: string) => items.length > 0 && (
    <section className="section !py-6 md:!py-8">
      <SectionHeading title={title(key, fallback)} viewAll={sec(key)?.view_all_url ?? viewAll} />
      <Rail>{items.slice(0, 10).map(p => <ProductCard key={p.slug} product={p} />)}</Rail>
    </section>
  );

  return (
    <div className="wrap">
      {/* 2 · Hero + side pre-order */}
      <div className="pt-4 md:pt-6"><Hero slides={heroSlides} side={side} /></div>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["truck", "Delivery across Bangladesh", "Flat ৳70, cash on delivery"],
          ["shield", "Checked before packing", "Sealed packs, honest weights"],
          ["leaf", "Small-batch sourcing", "Directly from farm families"],
          ["check", "Happy return", "Something wrong? We make it right"]].map(([icon, t, s]) => (
          <div key={t} className="flex items-center gap-3 rounded-card border border-line bg-band px-4 py-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-primary"><Icon name={icon} size={20} /></span>
            <span className="leading-tight"><b className="block text-[13px] text-ink">{t}</b><span className="text-[11.5px] text-muted">{s}</span></span>
          </div>
        ))}
      </div>

      {/* 3 · Featured categories — 11 circles */}
      <section className="section !pb-4">
        <SectionHeading title={title("featured-categories", "Featured Categories")} align="center" />
        <Rail className="no-scrollbar flex snap-x gap-4 overflow-x-auto pb-1 md:justify-between">
          {home.categories.slice(0, 11).map(c => (
            <Link key={c.slug} href={`/collections/${c.slug}`} className="group w-[92px] shrink-0 snap-start text-center lg:w-[100px]">
              <span className="block aspect-square overflow-hidden rounded-full border-2 border-line transition group-hover:border-primary group-hover:shadow-pop">
                <PackArt title={c.tile_label ?? c.name} category={c.slug} slug={`cat-${c.slug}`} />
              </span>
              <span className="mt-2 block text-[12.5px] font-semibold leading-tight text-ink group-hover:text-primary">{c.tile_label ?? c.name}</span>
            </Link>
          ))}
        </Rail>
      </section>

      {/* 4 · Top selling — 4 horizontal */}
      <section className="section !py-6 md:!py-8">
        <SectionHeading title={title("top-selling", "Top Selling Products")} />
        <div className="grid gap-3 sm:grid-cols-2 md:gap-5 xl:grid-cols-4">
          {home.top_selling.slice(0, 4).map(p => <TopSellingCard key={p.slug} product={p} />)}
        </div>
      </section>

      {/* 5 · Brands */}
      <section className="section !py-6 md:!py-8">
        <SectionHeading title={title("our-brands", "Our Brands")} viewAll={sec("our-brands")?.view_all_url ?? "/all-brands"} viewAllLabel="SEE ALL" />
        <Rail>
          {home.brands.map(b => (
            <Link key={b.slug} href={`/brand/${b.slug}`} className="card flex h-36 items-center justify-center transition hover:border-primary hover:shadow-pop">
              <BrandLogo name={b.name} slug={b.slug} />
            </Link>
          ))}
        </Rail>
      </section>

      {/* 6 · Honey */}
      {productRail("all-natural-honey", "All Natural Honey", home.rails.honey ?? [], "/collections/honey")}

      {/* 7 · Combo deals — cream container */}
      <section className="my-4 rounded-card-lg bg-cream p-4 md:p-7">
        <SectionHeading title={title("exclusive-combo-deals", "Exclusive Combo Deals")} icon="gift"
          viewAll={sec("exclusive-combo-deals")?.view_all_url ?? "/combos"} viewAllLabel="View All" />
        <Rail>{home.combos.slice(0, 10).map(c => <ComboCard key={c.slug} combo={c} />)}</Rail>
      </section>

      {/* 8 · Dates */}
      {productRail("premium-dates", "Premium Dates Collection", home.rails.dates ?? [], "/collections/dates")}

      {/* 9 · Full-width banner */}
      <Link href={fullBanner?.link_url ?? "/collections/offer-zone"}
        className="group relative my-4 flex min-h-[150px] items-center overflow-hidden rounded-card-lg text-white md:min-h-[190px]"
        style={{ background: "linear-gradient(100deg,#0B2E24 30%,#166534 75%,#F97316 135%)" }}>
        <div className="z-10 max-w-xl p-7 md:p-10">
          {fullBanner?.title_bn && <p lang="bn" className="bn text-3xl font-bold md:text-4xl">{fullBanner.title_bn}</p>}
          <p className="mt-2 text-sm text-white/85">Rice, lentils, spices and oil for the whole month — one order, one delivery charge.</p>
          <span className="mt-4 inline-block rounded-[7px] bg-primary px-5 py-2.5 text-sm font-bold group-hover:bg-primary-hover">Shop the Offer Zone →</span>
        </div>
        <div className="absolute -right-4 top-1/2 hidden -translate-y-1/2 gap-3 md:flex">
          {[["rice", "Miniket Rice"], ["spices", "Turmeric"], ["oil-ghee", "Mustard Oil"]].map(([cat, t]) => (
            <span key={cat} className="h-36 w-36 overflow-hidden rounded-full border-4 border-white/20 shadow-pop">
              <PackArt title={t} category={cat} slug={`banner-${cat}`} />
            </span>
          ))}
        </div>
      </Link>

      {/* 10 · Cooking essentials · 11 · Organic certified */}
      {productRail("cooking-essentials", "Cooking Essentials", home.rails.cooking ?? [], "/collections/oil-ghee")}
      {productRail("organic-certified", "Organic Certified Products", home.rails["organic-certified"] ?? [], "/collections/organic-certified")}

      {/* 12 · Just for you + LOAD MORE */}
      <section className="section !py-6 md:!py-8">
        <SectionHeading title={title("just-for-you", "Just For You")} align="center" />
        <JustForYou initial={home.just_for_you.items} total={home.just_for_you.total} />
      </section>

      {/* 13 · Testimonials */}
      <section className="section">
        <SectionHeading title={title("testimonials", "What Our Happy Customers Say")} align="center" />
        <Rail className="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1 md:gap-5">
          {home.testimonials.map((t, i) => (
            <figure key={i} className="card flex w-[85%] shrink-0 snap-start flex-col gap-3 p-6 sm:w-[47%] lg:w-[32%]">
              <Stars value={t.stars} />
              <blockquote className="flex-1 text-[14px] leading-relaxed text-body">“{t.quote}”</blockquote>
              <figcaption className="flex items-center gap-3 border-t border-line pt-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">
                  {t.customer_name.split(" ").map(w => w[0]).slice(0, 2).join("")}
                </span>
                <span className="leading-tight"><b className="block text-[13.5px] text-ink">{t.customer_name}</b>
                  {t.location && <span className="text-xs text-muted">{t.location}</span>}</span>
              </figcaption>
            </figure>
          ))}
        </Rail>
      </section>
    </div>
  );
}
