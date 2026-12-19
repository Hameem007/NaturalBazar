import type { MetadataRoute } from "next";
import { getBrands, getCategories, getCombos, getProductsPage, seedCombos, seedProducts } from "@/lib/api";
import { FALLBACK_PAGES } from "./page/[slug]/fallback-content";

/** Part 8 SEO. Live catalog when the API answers, seed catalog when it does
 *  not (the read helpers already fall back), so the sitemap is never empty.
 *  Set NEXT_PUBLIC_SITE_URL to the real domain before launch. */
const SITE_URL  /* not exported: Next restricts metadata-route exports */ = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const [categories, brands, combosRes, productsRes] = await Promise.all([
    getCategories().catch(() => []),
    getBrands().catch(() => []),
    getCombos().catch(() => ({ items: seedCombos, total: seedCombos.length })),
    getProductsPage(0, 500).catch(() => ({ items: seedProducts, total: seedProducts.length })),
  ]);
  // Union live + seed slugs: a capped API page can never drop known products.
  const productSlugs = [...new Set([...productsRes.items.map(p => p.slug), ...seedProducts.map(p => p.slug)])];
  const comboSlugs = [...new Set([...combosRes.items.map(c => c.slug), ...seedCombos.map(c => c.slug)])];
  const categorySlugs = [...new Set(categories.flatMap(c => [c.slug, ...(c.children ?? []).map(x => x.slug)]))];

  const entry = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]) =>
    ({ url: `${SITE_URL}${path}`, lastModified: now, changeFrequency, priority });

  return [
    entry("/", 1, "daily"),
    entry("/combos", 0.8, "daily"),
    entry("/all-brands", 0.6, "weekly"),
    entry("/search", 0.4, "weekly"),
    entry("/track-order", 0.4, "monthly"),
    ...categorySlugs.map(s => entry(`/collections/${s}`, 0.8, "daily")),
    ...productSlugs.map(s => entry(`/products/${s}`, 0.7, "weekly")),
    ...comboSlugs.map(s => entry(`/combo/${s}`, 0.7, "weekly")),
    ...brands.map(b => entry(`/brand/${b.slug}`, 0.5, "weekly")),
    ...Object.keys(FALLBACK_PAGES).map(s => entry(`/page/${s}`, s === "faq" ? 0.6 : 0.4, "monthly")),
  ];
}
