import type { Metadata } from "next";
import { CatalogListing, PageHeader } from "@/components/catalog/Catalog";
import { cleanQuery, SEARCH_FLAGS, SEARCH_SORTS } from "@/components/catalog/params";
import { getBrands, getSearch } from "@/lib/api";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = cleanQuery(await searchParams, { sorts: SEARCH_SORTS, keyword: true });
  return { title: q.keyword ? `Search: ${q.keyword}` : "Search", robots: { index: false } };
}

/** Search results (§5.3): 12/page, own sort set (incl. Best Selling, no
 * Oldest/Offered), sidebar reordered flags → price → all brands, no category
 * filter, no per-page select. Empty state keeps the audited heading but not
 * its "Showing 1 - 0 of 0" bug. */
export default async function SearchPage({ searchParams }: Props) {
  const query = cleanQuery(await searchParams, { sorts: SEARCH_SORTS, keyword: true });
  const [data, brands] = await Promise.all([getSearch({ ...query, per_page: 12 }), getBrands()]);
  // Search facets are global, not result-scoped: every brand, every real flag.
  const withFacets = {
    ...data,
    facets: {
      ...data.facets,
      brands: brands.length ? brands.map(b => ({ slug: b.slug, name: b.name })) : data.facets.brands,
      flags: [...new Set([...SEARCH_FLAGS, ...data.facets.flags])],
    },
  };

  return (
    <div className="wrap section">
      <PageHeader
        title={query.keyword ? `Results for “${query.keyword}”` : "Shop All Products"}
        crumbs={[{ label: "Shop" }]} />
      <CatalogListing
        basePath="/search" query={query} data={withFacets}
        sorts={SEARCH_SORTS} variant="search"
        emptyTitle="Sorry! No Products Found"
        emptyMessage={query.keyword
          ? `Nothing matched “${query.keyword}” with those filters. Try a shorter word — “honey”, “gurr”, “dates” — or clear the filters.`
          : "Try a different word, or clear the filters."}
      />
    </div>
  );
}
