import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogListing, PageHeader } from "@/components/catalog/Catalog";
import { CATEGORY_SORTS, cleanQuery } from "@/components/catalog/params";
import { getCategories, getCollection } from "@/lib/api";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const { category } = await getCollection(slug);
  return category
    ? { title: category.name, description: `Shop ${category.name} at Natural Bazar — honest pantry staples, delivered across Bangladesh with cash on delivery.` }
    : { title: "Collection not found" };
}

/** Category listing (§5.2): H1 + breadcrumb, filter sidebar, toolbar,
 * 4-column grid, pagination. Mixed collections (Offer Zone, Gurr) get the
 * SHOW All/Products/Combos group and drop the category filter; their price
 * range covers combos too (an audited bug, fixed). */
export default async function CollectionPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = cleanQuery(await searchParams, {
    sorts: CATEGORY_SORTS, perPage: true, mixed: true, subcategories: true,
  });
  const [data, categories] = await Promise.all([getCollection(slug, query), getCategories()]);
  if (!data.category) notFound();
  const cat = data.category;
  const parent = cat.parent_slug ? categories.find(c => c.slug === cat.parent_slug) : undefined;

  return (
    <div className="wrap section">
      <PageHeader title={cat.name}
        crumbs={[...(parent ? [{ label: parent.name, href: `/collections/${parent.slug}` }] : []), { label: cat.name }]} />
      <CatalogListing
        basePath={`/collections/${slug}`} query={query} data={data}
        sorts={CATEGORY_SORTS} showPerPage showSubcategories
        mixed={!!cat.is_mixed_products_combos}
        emptyTitle="Nothing matches those filters"
        emptyMessage={`No ${cat.name} items fit that combination yet. Widen the price range or clear a filter or two.`}
      />
    </div>
  );
}
