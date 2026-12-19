import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/cards";
import { BuyBox, FrequentlyBought, Gallery } from "@/components/product/ProductClient";
import { ProductTabs } from "@/components/product/ProductTabs";
import { Breadcrumb, SectionHeading } from "@/components/ui";
import { getProduct, getPublicSettings } from "@/lib/api";
import { taka2 } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getProduct(slug);
  if (!data) return { title: "Product not found" };
  const p = data.product;
  return {
    title: p.title,
    description: `${p.title} — ${taka2(p.price)} at Natural Bazar. Cash on delivery, flat delivery charge, packed close to the source.`,
  };
}

/** Product detail (§5.5-5.6): breadcrumb Home > Products, gallery + buy box
 * (Save %, sibling size chips, stepper, 2x2 actions, brand, pre-order and
 * Stock Out states), tabs, Frequently Bought Together, Related (12). */
export default async function ProductPage({ params }: Props) {
  const { slug } = await params;
  const [data, settings] = await Promise.all([getProduct(slug), getPublicSettings()]);
  if (!data) notFound();
  const { product: p } = data;
  const contact = {
    // Demo numbers until the real ones are set in admin settings.
    whatsapp: String(settings.store.whatsapp ?? "+8801700000000"),
    phone: String(settings.store.phone ?? "+880 9600-000000"),
    deliveryCharge: settings.delivery.flat_charge ?? 70,
  };

  return (
    <div className="wrap section">
      <div className="mb-6"><Breadcrumb items={[{ label: "Products" }]} /></div>

      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <Gallery key={`gallery-${p.slug}`} product={p} />
        <BuyBox key={`buy-${p.slug}`} product={p} siblings={data.siblings ?? []} contact={contact} />
      </div>

      <ProductTabs key={`tabs-${p.slug}`} product={p} reviews={data.reviews ?? []}
        summary={data.review_summary ?? { average: 0, count: 0, recommended_percent: 0, distribution: {} }} />

      <FrequentlyBought products={(data.frequently_bought_together ?? []).filter(x => x.slug !== p.slug)} />

      {data.related?.length > 0 && (
        <section className="mt-12">
          <SectionHeading title="Related Products"
            viewAll={`/collections/${p.category_slug}`} viewAllLabel="MORE PRODUCTS" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-6">
            {data.related.filter(x => x.slug !== p.slug).slice(0, 12).map(x => (
              <ProductCard key={x.slug} product={x} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
