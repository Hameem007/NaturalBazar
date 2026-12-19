import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/catalog/Catalog";
import { Icon } from "@/components/icons";
import { BrandLogo } from "@/components/PackArt";
import { EmptyState } from "@/components/ui";
import { getBrands } from "@/lib/api";

export const metadata: Metadata = {
  title: "Our Brands",
  description: "The farms, co-operatives and small-batch makers behind Natural Bazar's honey, oils, gurr, dates and spices.",
};

/** All Brands (§5.4): banner + logo cards. The audited page still said
 * "Brand Title"; this one ships with real copy. */
export default async function AllBrandsPage() {
  const brands = [...(await getBrands())].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  return (
    <div className="wrap section">
      <div className="relative mb-8 overflow-hidden rounded-card-lg bg-brand px-6 py-10 text-white md:px-10 md:py-12">
        <span aria-hidden className="absolute -right-8 -top-10 text-white/10"><Icon name="leaf" size={190} /></span>
        <span aria-hidden className="absolute -bottom-14 right-36 hidden text-primary/25 md:block"><Icon name="leaf" size={120} /></span>
        <p className="micro-label text-combo">Natural Bazar</p>
        <h1 className="mt-2 max-w-xl text-[28px] font-extrabold leading-tight md:text-[36px]">
          Our Brands
        </h1>
        <p className="mt-2.5 max-w-xl text-[15px] text-white/80">
          Small farms, co-operatives and family makers we buy from directly — so the
          honey tastes like the flower it came from, and the gurr tastes like winter.
        </p>
        <p className="bn mt-3 text-sm font-medium text-white/70">খাঁটি পণ্য, সরাসরি কৃষকের কাছ থেকে</p>
      </div>

      <PageHeader title="Shop by Brand" crumbs={[{ label: "All Brands" }]} />
      {brands.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-4 lg:grid-cols-4">
          {brands.map(b => (
            <Link key={b.slug} href={`/brand/${b.slug}`}
              className="card group flex flex-col items-center px-4 py-7 transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-pop">
              <BrandLogo name={b.name} slug={b.slug} />
              <span className="mt-4 text-xs font-bold tracking-wide text-primary">
                {b.product_count ? `${b.product_count} PRODUCTS · ` : ""}SHOP BRAND →
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card"><EmptyState title="No brands yet" message="Brands added in the admin will appear here."
          action={{ label: "Browse the shop", href: "/search" }} /></div>
      )}
    </div>
  );
}
