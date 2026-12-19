/** URL query-param helpers for catalog pages (Parts 4-5).
 * Filters live in the URL so views are shareable (architecture §5.2):
 * multi-select facets are CSV (?brand=a,b&flag=pre_order), page resets on
 * any filter/sort change, pagination preserves everything else. */

export type Query = Record<string, string>;

export const CATEGORY_SORTS = [
  { value: "default", label: "Default Sorting" },
  { value: "latest", label: "Sort by Latest" },
  { value: "oldest", label: "Sort by Oldest" },
  { value: "price_asc", label: "Price Low to High" },
  { value: "price_desc", label: "Price High to Low" },
  { value: "offered", label: "Offered Products" },
] as const;

export const SEARCH_SORTS = [
  { value: "default", label: "Default Sorting" },
  { value: "best_selling", label: "Best Selling" },
  { value: "latest", label: "Sort by Latest" },
  { value: "price_asc", label: "Price Low to High" },
  { value: "price_desc", label: "Price High to Low" },
] as const;

export const PER_PAGE_OPTIONS = [16, 20, 24, 36];

/** Real product flags in this catalog (the audited store listed 8, two of
 * which — "New Flag", "Best Collection" — matched nothing; §11 fix). */
export const SEARCH_FLAGS = [
  "pre_order", "free_delivery", "trending_items", "best_selling",
  "new_arrival", "offered_items", "organic_certified",
];

type Raw = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

/** Whitelist + sanitise incoming searchParams before they reach the API. */
export function cleanQuery(
  raw: Raw,
  opts: { sorts: readonly { value: string }[]; perPage?: boolean; keyword?: boolean; mixed?: boolean; subcategories?: boolean },
): Query {
  const q: Query = {};
  const put = (k: string, v?: string) => { if (v) q[k] = v; };
  if (opts.keyword) put("keyword", first(raw.keyword) ?? first(raw.q));
  if (opts.subcategories) put("subcategory", first(raw.subcategory));
  put("brand", first(raw.brand));
  put("flag", first(raw.flag));
  for (const k of ["min_price", "max_price"] as const) {
    const n = Number(first(raw[k]));
    if (first(raw[k]) && Number.isFinite(n) && n >= 0) q[k] = String(Math.round(n));
  }
  if (q.min_price && q.max_price && Number(q.min_price) > Number(q.max_price))
    [q.min_price, q.max_price] = [q.max_price, q.min_price];
  const itemType = first(raw.item_type);
  if (opts.mixed && itemType && ["products", "combos"].includes(itemType)) q.item_type = itemType;
  const sort = first(raw.sort);
  if (sort && sort !== "default" && opts.sorts.some(s => s.value === sort)) q.sort = sort;
  const per = Number(first(raw.per_page));
  if (opts.perPage && PER_PAGE_OPTIONS.includes(per) && per !== 16) q.per_page = String(per);
  const page = Math.floor(Number(first(raw.page)));
  if (Number.isFinite(page) && page > 1) q.page = String(page);
  return q;
}

export const toUrl = (basePath: string, q: Query) => {
  const s = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  return s ? `${basePath}?${s}` : basePath;
};

export const csvList = (v?: string) => (v ? v.split(",").filter(Boolean) : []);

/** Filter keys only — sort/per_page/page/keyword don't count as "filtered". */
export const FILTER_KEYS = ["subcategory", "brand", "flag", "min_price", "max_price", "item_type"];
export const hasFilters = (q: Query) => FILTER_KEYS.some(k => q[k]);

/** "Showing 1 - 16 of 39 results" — never the audited "1 - 0 of 0" bug. */
export function showingText(page: number, perPage: number, total: number, count: number) {
  if (!total) return "Showing 0 of 0 results";
  const from = (page - 1) * perPage + 1;
  return `Showing ${from} - ${from + count - 1} of ${total} results`;
}
