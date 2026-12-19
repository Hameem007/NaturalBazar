import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogCard } from "@/components/cards";
import { BrandDescription, PageHeader, Pager } from "@/components/catalog/Catalog";
import { showingText } from "@/components/catalog/params";
import { BrandLogo } from "@/components/PackArt";
import { EmptyState, SectionHeading } from "@/components/ui";
import { getBrand } from "@/lib/api";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
const pageOf = (raw: Record<string, string | string[] | undefined>) => {
  const n = Math.floor(Number(Array.isArray(raw.page) ? raw.page[0] : raw.page));
  return Number.isFinite(n) && n > 1 ? n : 1;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getBrand(slug);
  return data
    ? { title: data.brand.name, description: data.brand.description ?? `Shop ${data.brand.name} at Natural Bazar.` }
    : { title: "Brand not found" };
}

/** Brand page (§5.4): logo card + description with Read More, Brand Products
 * grid, 20 per page, deliberately no filters and no sort. */
export default async function BrandPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const page = pageOf(await searchParams);
  const data = await getBrand(slug, page, 20);
  if (!data) notFound();
  const { brand } = data;

  return (
    <div className="wrap section">
      <PageHeader title={brand.name} crumbs={[{ label: "All Brands", href: "/all-brands" }, { label: brand.name }]} />

      <div className="card mb-10 grid items-center gap-6 p-6 sm:grid-cols-[200px_minmax(0,1fr)] md:p-8">
        <div className="flex min-h-36 items-center justify-center rounded-card bg-cream px-4 py-6">
          <BrandLogo name={brand.name} slug={brand.slug} />
        </div>
        <div>
          <p className="micro-label mb-2 text-primary">About the brand</p>
          <BrandDescription key={brand.slug} text={brand.description
            ?? `${brand.name} supplies small-batch pantry staples to Natural Bazar, packed close to the source and checked before they reach your kitchen.`} />
          <p className="mt-4 text-[13px] font-semibold text-muted">
            {data.total} {data.total === 1 ? "product" : "products"} in the shop
          </p>
        </div>
      </div>

      <SectionHeading title="Brand Products" />
      {data.items.length ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {data.items.map(item => <CatalogCard key={`${item.type}-${item.slug}`} item={item} />)}
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-muted">{showingText(data.page, data.per_page, data.total, data.items.length)}</p>
            <Pager basePath={`/brand/${slug}`} query={{}} page={data.page} pages={data.pages} />
          </div>
        </>
      ) : (
        <div className="card"><EmptyState title="Nothing from this brand yet"
          message="Their next batch is on its way. Meanwhile, the Offer Zone is well stocked."
          action={{ label: "Browse the Offer Zone", href: "/collections/offer-zone" }} /></div>
      )}
    </div>
  );
}
