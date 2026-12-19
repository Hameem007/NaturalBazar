/**
 * API client per ../../CONTRACT.md.
 * READ catalog endpoints fall back to src/data/seed.json when the backend is
 * unreachable (same filtering/sorting/pagination semantics), so build and
 * render never break. Mutations (apiFetch) always hit the API and throw a
 * clear ApiError if it is down.
 */
import seedRaw from "@/data/seed.json";
import type {
  Banner, Brand, BrandResponse, CatalogItem, Category, CollectionParams, CollectionResponse,
  Combo, ComboDetail, District, Facets, HomeData, PageContent, Product, ProductDetail,
  PublicSettings, SearchParams, SearchResponse,
} from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any; // loose seed/API JSON, normalized at the boundary
const seed = seedRaw as unknown as Any;

export class ApiError extends Error { constructor(msg: string, public status = 0) { super(msg); } }

async function request(path: string, init: RequestInit = {}, timeoutMs = 3000): Promise<any> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_URL}${path}`, { cache: "no-store", ...init, signal: ctl.signal });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw new ApiError(data?.detail ?? data?.message ?? `Request failed (${res.status})`, res.status);
    return data;
  } finally { clearTimeout(t); }
}
async function read<T>(path: string, fallback: () => T, normalize?: (d: any) => T): Promise<T> {
  try { const d = await request(path); return normalize ? normalize(d) : d; }
  catch { return fallback(); }
}

/** Mutations / authed calls. Token auto-read from localStorage `nb_token` in the browser.
 *  e.g. apiFetch("/orders", { method: "POST", body: {...} }) */
export async function apiFetch<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; token?: string | null; headers?: Record<string, string> } = {},
): Promise<T> {
  const token = opts.token ?? (typeof window !== "undefined" ? localStorage.getItem("nb_token") : null);
  try {
    return await request(path, {
      method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...opts.headers,
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    }, 10000);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("Could not reach the Natural Bazar server. Please make sure the backend is running and try again.");
  }
}

const qs = (p: Any) => {
  const u = new URLSearchParams();
  Object.entries(p).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") u.set(k, String(v)); });
  const s = u.toString(); return s ? `?${s}` : "";
};
const list = (d: any): any[] => (Array.isArray(d) ? d : d?.items ?? d?.results ?? []);

/* ---------- seed catalog (fallback source of truth) ---------- */
const brandName = (slug?: string | null) => seed.brands.find((b: Any) => b.slug === slug)?.name ?? null;
export const seedProducts: Product[] = seed.products.map((p: Any, i: number) => ({
  rating_average: 0, rating_count: 0, ...p, id: p.id ?? i + 1, brand_name: p.brand_name ?? brandName(p.brand_slug),
} as Product));
export const seedCombos: Combo[] = seed.combos.map((c: Any, i: number) => ({
  ...c, id: c.id ?? i + 1,
  items: (c.items ?? []).map((it: Any) => {
    const p = seedProducts.find(x => x.slug === it.product_slug);
    return { ...it, title: it.title ?? p?.title ?? it.product_slug, price: p?.price, image_path: p?.image_path };
  }),
} as Combo));
function buildTree(cats: Any[]): Category[] {
  const all: Category[] = cats.map(c => ({ ...c, children: c.children ?? [] }) as Category);
  if (!all.some(c => c.children.length))
    all.forEach(c => { c.children = all.filter(x => x.parent_slug === c.slug).sort((a, b) => a.sort_order - b.sort_order); });
  const top = all.filter(c => !c.parent_slug);
  return (top.length ? top : all).sort((a, b) => a.sort_order - b.sort_order);
}
export const seedCategories: Category[] = buildTree(seed.categories);
const allSeedCats: Any[] = seed.categories;
const findCat = (slug: string): Category | null => {
  const c = allSeedCats.find(x => x.slug === slug);
  return c ? { ...c, children: allSeedCats.filter(x => x.parent_slug === slug).map(x => ({ ...x, children: [] }) as Category) } : null;
};
const discounted = (x: { price: number; compare_at_price: number | null }) => !!x.compare_at_price && x.compare_at_price > x.price;
const asProduct = (p: Product): CatalogItem => ({ type: "product", ...p });
const asCombo = (c: Combo): CatalogItem => ({ type: "combo", ...c });
/** Deterministic category-interleaved order, shared by home + load-more (no repeats). */
const justForYouOrder = () => [...seedProducts].sort((a, b) => ((a.id * 37) % 97) - ((b.id * 37) % 97));

/* ---------- shared list logic (filters / sort / facets / paging) ---------- */
function sortItems(items: CatalogItem[], sort = "default"): CatalogItem[] {
  const by: Record<string, (a: CatalogItem, b: CatalogItem) => number> = {
    latest: (a, b) => b.id - a.id, oldest: (a, b) => a.id - b.id,
    price_asc: (a, b) => a.price - b.price, price_desc: (a, b) => b.price - a.price,
    offered: (a, b) => ((b.compare_at_price ?? b.price) - b.price) - ((a.compare_at_price ?? a.price) - a.price),
    best_selling: (a, b) =>
      Number(b.type === "product" && b.flags.includes("best_selling")) - Number(a.type === "product" && a.flags.includes("best_selling")),
  };
  return by[sort] ? [...items].sort(by[sort]) : items;
}
function facetsOf(items: CatalogItem[], cat?: Category | null): Facets {
  const prices = items.map(i => i.price);
  const brands = new Map<string, string>(); const flags = new Set<string>();
  items.forEach(i => { if (i.type === "product") { if (i.brand_slug) brands.set(i.brand_slug, i.brand_name ?? i.brand_slug); i.flags.forEach(f => flags.add(f)); } });
  return {
    price: { min: prices.length ? Math.min(...prices) : 0, max: prices.length ? Math.max(...prices) : 0 },
    brands: [...brands].map(([slug, name]) => ({ slug, name })),
    flags: [...flags],
    subcategories: (cat?.children ?? []).map(c => ({ slug: c.slug, name: c.name })),
  };
}
const csv = (v?: string) => (v ? v.split(",").filter(Boolean) : []);
function applyFilters(items: CatalogItem[], p: CollectionParams): CatalogItem[] {
  const subs = csv(p.subcategory), brands = csv(p.brand), flags = csv(p.flag);
  return items.filter(i => {
    if (p.item_type === "products" && i.type !== "product") return false;
    if (p.item_type === "combos" && i.type !== "combo") return false;
    if (p.min_price !== undefined && p.min_price !== "" && i.price < Number(p.min_price)) return false;
    if (p.max_price !== undefined && p.max_price !== "" && i.price > Number(p.max_price)) return false;
    if (subs.length && !(i.type === "product" && i.subcategory_slug && subs.includes(i.subcategory_slug))) return false;
    if (brands.length && !(i.type === "product" && i.brand_slug && brands.includes(i.brand_slug))) return false;
    if (flags.length && !(i.type === "product" && flags.some(f => i.flags.includes(f)))) return false;
    return true;
  });
}
function paginate(items: CatalogItem[], p: CollectionParams, defaultPer: number, facets: Facets) {
  const per_page = Math.max(1, Number(p.per_page) || defaultPer);
  const pages = Math.max(1, Math.ceil(items.length / per_page));
  const page = Math.min(pages, Math.max(1, Number(p.page) || 1));
  return { items: items.slice((page - 1) * per_page, page * per_page), total: items.length, page, per_page, pages, facets };
}
/** Tolerate facets arriving as strings or objects; always hand builders {slug,name}[]. */
function normalizeFacets(f: Any = {}): Facets {
  const opt = (x: any) => typeof x === "string"
    ? { slug: x, name: brandName(x) ?? allSeedCats.find(c => c.slug === x)?.name ?? x }
    : { slug: x.slug ?? x.value, name: x.name ?? x.label ?? x.slug, count: x.count };
  return {
    price: { min: f.price?.min ?? 0, max: f.price?.max ?? 0 },
    brands: (f.brands ?? []).map(opt), subcategories: (f.subcategories ?? []).map(opt),
    flags: (f.flags ?? []).map((x: any) => (typeof x === "string" ? x : x.slug ?? x.name ?? x.value)),
  };
}
const normalizeList = (d: Any, per: number) => ({
  ...d, items: list(d).map((i: Any) => ({ type: i.type ?? ("items" in i ? "combo" : "product"), ...i }) as CatalogItem),
  total: d.total ?? list(d).length, page: d.page ?? 1, per_page: d.per_page ?? per,
  pages: d.pages ?? Math.max(1, Math.ceil((d.total ?? list(d).length) / (d.per_page ?? per))),
  facets: normalizeFacets(d.facets),
});

/* ---------- reads ---------- */
export function getHome(): Promise<HomeData> {
  return read("/home", () => {
    const rail = (cat: string, n = 10) => seedProducts.filter(p => p.category_slug === cat).slice(0, n);
    const organic = seedProducts.filter(p => p.category_slug === "organic-certified" || p.flags.includes("organic_certified"));
    return {
      sections: seed.home_sections, banners: seed.banners as Banner[],
      categories: seedCategories.filter(c => c.is_featured_tile),
      brands: seed.brands, combos: seedCombos, testimonials: seed.testimonials,
      top_selling: [...seedProducts.filter(p => p.flags.includes("best_selling"))]
        .sort((a, b) => Number(discounted(b)) - Number(discounted(a))).slice(0, 4),
      rails: { honey: rail("honey"), dates: rail("dates"), cooking: rail("oil-ghee"), "organic-certified": organic.slice(0, 10) },
      just_for_you: { items: justForYouOrder().slice(0, 10), total: seedProducts.length },
    };
  }, d => ({ ...d, rails: { cooking: d.rails?.cooking ?? d.rails?.["oil-ghee"] ?? [], ...d.rails } }));
}
export const getCategories = (): Promise<Category[]> =>
  read("/categories", () => seedCategories, d => buildTree(list(d).length ? list(d) : d.categories ?? []));
export const getBrands = (): Promise<Brand[]> => read("/brands", () => seed.brands, d => list(d).length ? list(d) : d.brands ?? []);

export async function suggest(q: string): Promise<Product[]> {
  if (!q.trim()) return [];
  return read(`/search/suggest${qs({ q })}`, () => {
    const k = q.toLowerCase();
    return seedProducts.filter(p => `${p.title} ${p.category_slug} ${p.brand_name ?? ""}`.toLowerCase().includes(k)).slice(0, 8);
  }, d => list(d).slice(0, 8));
}
export const getSuggest = suggest;

function collectionBase(slug: string): { category: Category | null; items: CatalogItem[] } {
  const category = findCat(slug);
  if (slug === "offer-zone")
    return { category, items: [...seedProducts.filter(p => discounted(p) || p.flags.includes("offered_items")).map(asProduct),
      ...seedCombos.filter(discounted).map(asCombo)] };
  if (!category) return { category: null, items: [] };
  let products = category.parent_slug
    ? seedProducts.filter(p => p.subcategory_slug === slug)
    : seedProducts.filter(p => p.category_slug === slug);
  if (slug === "organic-certified")
    products = seedProducts.filter(p => p.category_slug === slug || p.flags.includes("organic_certified"));
  const combos = category.is_mixed_products_combos ? seedCombos.filter(c => c.category_slug === slug) : [];
  return { category, items: [...products.map(asProduct), ...combos.map(asCombo)] };
}
export function getCollection(slug: string, params: CollectionParams = {}): Promise<CollectionResponse> {
  return read(`/collections/${encodeURIComponent(slug)}${qs(params)}`, () => {
    const { category, items } = collectionBase(slug);
    return { category, ...paginate(sortItems(applyFilters(items, params), params.sort), params, 16, facetsOf(items, category)) };
  }, d => ({ category: d.category ?? null, ...normalizeList(d, 16) }));
}
export function getSearch(params: SearchParams = {}): Promise<SearchResponse> {
  return read(`/search${qs(params)}`, () => {
    const k = (params.keyword ?? "").toLowerCase().trim();
    const base = seedProducts
      .filter(p => !k || `${p.title} ${p.category_slug} ${p.subcategory_slug ?? ""} ${p.brand_name ?? ""} ${p.sku}`.toLowerCase().includes(k))
      .map(asProduct);
    return { keyword: params.keyword, ...paginate(sortItems(applyFilters(base, params), params.sort), params, 12, facetsOf(base)) };
  }, d => normalizeList(d, 12));
}
export function getProduct(slug: string): Promise<ProductDetail | null> {
  return read(`/products/${encodeURIComponent(slug)}`, () => {
    const product = seedProducts.find(p => p.slug === slug);
    if (!product) return null;
    const sameCat = seedProducts.filter(p => p.category_slug === product.category_slug && p.slug !== slug);
    return {
      product,
      siblings: seedProducts.filter(p => p.product_group_slug && p.product_group_slug === product.product_group_slug)
        .sort((a, b) => (a.size_sort_order ?? 0) - (b.size_sort_order ?? 0)),
      related: [...sameCat, ...seedProducts.filter(p => p.category_slug !== product.category_slug)].slice(0, 12),
      frequently_bought_together: sameCat.slice(0, 4),
      reviews: [], review_summary: { average: 0, count: 0, recommended_percent: 0, distribution: { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 } },
    };
  }, d => (d?.product ? { siblings: [], related: [], frequently_bought_together: [], reviews: [], ...d } : null));
}
export const getCombos = (): Promise<{ items: Combo[]; total: number }> =>
  read("/combos", () => ({ items: seedCombos, total: seedCombos.length }),
    d => ({ items: list(d), total: d.total ?? list(d).length }));
export function getCombo(slug: string): Promise<ComboDetail | null> {
  return read(`/combos/${encodeURIComponent(slug)}`, () => {
    const combo = seedCombos.find(c => c.slug === slug);
    return combo ? { combo, related: seedCombos.filter(c => c.slug !== slug).slice(0, 5) } : null;
  }, d => (d?.combo ? { related: [], ...d } : d?.slug ? { combo: d, related: [] } : null));
}
export function getBrand(slug: string, page: number | string = 1, perPage = 20): Promise<BrandResponse | null> {
  return read(`/brands/${encodeURIComponent(slug)}${qs({ page, per_page: perPage })}`, () => {
    const brand = seed.brands.find((b: Any) => b.slug === slug);
    if (!brand) return null;
    const items = seedProducts.filter(p => p.brand_slug === slug).map(asProduct);
    const { facets: _f, ...rest } = paginate(items, { page, per_page: perPage }, perPage, facetsOf(items));
    return { brand, ...rest };
  }, d => (d?.brand ? { ...normalizeList(d, perPage), brand: d.brand } : null));
}
export const getProductsPage = (offset = 0, limit = 10): Promise<{ items: Product[]; total: number }> =>
  read(`/products${qs({ offset, limit })}`,
    () => ({ items: justForYouOrder().slice(offset, offset + limit), total: seedProducts.length }),
    d => ({ items: list(d), total: d.total ?? list(d).length }));
export const getDistricts = (): Promise<District[]> =>
  read("/districts", () => seed.districts.map((d: Any, i: number) => ({
    id: d.id ?? i + 1, name: d.name, delivery_charge: d.delivery_charge ?? 70,
    thanas: (d.thanas ?? []).map((t: any, j: number) => (typeof t === "string" ? { id: j + 1, name: t } : t)),
  })), d => list(d).length ? list(d) : d.districts ?? []);

export const DEFAULT_SETTINGS: PublicSettings = {
  store: { name: "Natural Bazar", tagline: "Honest pantry staples from Bangladeshi farms, delivered to your door.",
    phone: "+880 9600-000000", whatsapp: "+8801700000000", email: "hello@naturalbazar.demo", address: "Dhaka, Bangladesh" },
  delivery: { flat_charge: 70 },
  payments: { cod: { enabled: true }, bkash: { enabled: true, mode: "manual", merchant_number: "01700-000000" },
    online: { enabled: true, provider: "demo" } },
  advance_plans: [50, 75, 100], auth: { otp_enabled: true, google_enabled: false }, chat: {}, analytics: {},
};
export const getPublicSettings = (): Promise<PublicSettings> =>
  read("/settings/public", () => DEFAULT_SETTINGS, d => ({ ...DEFAULT_SETTINGS, ...d }));
export const getPage = (slug: string): Promise<PageContent | null> =>
  read(`/pages/${encodeURIComponent(slug)}`,
    () => seed.pages.find((p: Any) => p.slug === slug) ?? null,
    d => d?.page ?? (d?.slug ? d : null));
