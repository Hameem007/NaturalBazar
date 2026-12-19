"use client";
/** Part 4 catalog UI (architecture §5.2-5.4): filter sidebar with dual price
 * slider + CSV checkbox facets + SHOW on mixed collections, sort/per-page
 * toolbar, 4-column grid, query-preserving pagination. All state is in the
 * URL — this component only rewrites query params and lets the server refetch. */
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CatalogCard } from "@/components/cards";
import { Icon } from "@/components/icons";
import { Breadcrumb, EmptyState, Pagination } from "@/components/ui";
import { flagLabel, taka } from "@/lib/format";
import type { FacetOption, ListResponse } from "@/lib/types";
import { csvList, hasFilters, PER_PAGE_OPTIONS, showingText, toUrl, type Query } from "./params";

export function PageHeader({ title, crumbs, intro }: {
  title: string; crumbs: { label: string; href?: string }[]; intro?: string;
}) {
  return (
    <div className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h1 className="text-[26px] font-extrabold leading-tight text-ink md:text-[32px]">
          {title}
          <span className="mt-2 block h-[3px] w-14 rounded-full bg-primary" />
        </h1>
        <Breadcrumb items={crumbs} />
      </div>
      {intro && <p className="mt-3 max-w-2xl text-muted">{intro}</p>}
    </div>
  );
}

/** Pagination that keeps every current filter/sort param. */
export function Pager({ basePath, query, page, pages }: { basePath: string; query: Query; page: number; pages: number }) {
  return <Pagination page={page} pages={pages}
    hrefFor={p => toUrl(basePath, { ...query, ...(p > 1 ? { page: String(p) } : { page: "" }) })} />;
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className="border-b border-line py-4 last:border-b-0">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left">
        <span className="micro-label">{title}</span>
        <Icon name="chevron" size={16} className={`text-muted transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="mt-3">{children}</div>}
    </section>
  );
}

const rowCls = "flex cursor-pointer items-center gap-2.5 py-1 text-[13.5px] text-body hover:text-primary";
const boxCls = "h-4 w-4 shrink-0 cursor-pointer accent-[#f97316]";

function CheckList({ options, selected, onToggle }: {
  options: FacetOption[]; selected: string[]; onToggle: (slug: string, on: boolean) => void;
}) {
  return (
    <ul className="max-h-64 overflow-y-auto pr-1">
      {options.map(o => (
        <li key={o.slug}>
          <label className={rowCls}>
            <input type="checkbox" className={boxCls} checked={selected.includes(o.slug)}
              onChange={e => onToggle(o.slug, e.target.checked)} />
            <span className="min-w-0 flex-1 truncate">{o.name}</span>
            {o.count !== undefined && <span className="text-xs text-muted">({o.count})</span>}
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Dual-thumb orange slider: two range inputs over one track (thumbs only
 * take pointer events). Commits to the URL on release, not on every tick. */
function PriceRange({ min, max, value, onCommit }: {
  min: number; max: number; value: [number, number]; onCommit: (lo: number, hi: number) => void;
}) {
  const [lo, setLo] = useState(value[0]);
  const [hi, setHi] = useState(value[1]);
  const pct = (n: number) => ((n - min) / Math.max(1, max - min)) * 100;
  const step = max - min > 800 ? 10 : 5;
  const commit = () => { if (lo !== value[0] || hi !== value[1]) onCommit(lo, hi); };
  const common = {
    type: "range", min, max, step, className: "nb-range",
    onPointerUp: commit, onKeyUp: commit, onBlur: commit,
  } as const;
  return (
    <div>
      <style>{`
        .nb-range{-webkit-appearance:none;appearance:none;pointer-events:none;position:absolute;inset:0;width:100%;height:24px;margin:0;background:transparent}
        .nb-range::-webkit-slider-runnable-track{background:transparent}
        .nb-range::-webkit-slider-thumb{-webkit-appearance:none;pointer-events:auto;height:18px;width:18px;border-radius:9999px;background:#fff;border:2.5px solid #f97316;box-shadow:0 1px 4px rgb(17 24 39/.25);cursor:grab}
        .nb-range::-moz-range-track{background:transparent}
        .nb-range::-moz-range-thumb{pointer-events:auto;height:14px;width:14px;border-radius:9999px;background:#fff;border:2.5px solid #f97316;box-shadow:0 1px 4px rgb(17 24 39/.25);cursor:grab}
        .nb-range:focus-visible{outline:2px solid #f97316;outline-offset:2px;border-radius:8px}`}</style>
      <div className="relative mx-1 h-6">
        <span className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line" />
        <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-primary"
          style={{ left: `${pct(lo)}%`, right: `${100 - pct(hi)}%` }} />
        <input {...common} aria-label="Minimum price" value={lo}
          onChange={e => setLo(Math.min(Number(e.target.value), hi))} />
        <input {...common} aria-label="Maximum price" value={hi}
          onChange={e => setHi(Math.max(Number(e.target.value), lo))} />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-[13px] font-semibold text-ink">
        <span className="rounded-md bg-input px-2 py-1">{taka(lo)}</span>
        <span className="text-muted">—</span>
        <span className="rounded-md bg-input px-2 py-1">{taka(hi)}</span>
      </div>
    </div>
  );
}

export interface ListingProps {
  basePath: string; query: Query; data: ListResponse;
  sorts: readonly { value: string; label: string }[];
  showPerPage?: boolean; mixed?: boolean; showSubcategories?: boolean;
  /** Search reorders the sidebar: flags, price, brands (§5.3). */
  variant?: "category" | "search";
  emptyTitle: string; emptyMessage?: string;
}

export function CatalogListing({ basePath, query, data, sorts, showPerPage, mixed, showSubcategories, variant = "category", emptyTitle, emptyMessage }: ListingProps) {
  const router = useRouter();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [keyword, setKeyword] = useState(query.keyword ?? "");
  useEffect(() => setKeyword(query.keyword ?? ""), [query.keyword]);
  const { facets } = data;

  const go = (patch: Record<string, string | undefined>) => {
    const next: Query = { ...query };
    Object.entries(patch).forEach(([k, v]) => { if (v) next[k] = v; else delete next[k]; });
    delete next.page; // any filter/sort/per-page change starts again at page 1
    router.push(toUrl(basePath, next), { scroll: false });
  };
  const toggleCsv = (key: string) => (slug: string, on: boolean) => {
    const list = csvList(query[key]);
    go({ [key]: (on ? [...list, slug] : list.filter(s => s !== slug)).join(",") || undefined });
  };
  const clearFilters = () => {
    const keep: Query = {};
    ["keyword", "sort", "per_page"].forEach(k => { if (query[k]) keep[k] = query[k]; });
    router.push(toUrl(basePath, keep), { scroll: false });
  };

  const boundMin = Math.floor(facets.price.min), boundMax = Math.ceil(facets.price.max);
  const priceGroup = boundMax > boundMin && (
    <Group key="price" title="Price Range">
      <PriceRange min={boundMin} max={boundMax}
        value={[Math.max(boundMin, Number(query.min_price) || boundMin), Math.min(boundMax, Number(query.max_price) || boundMax)]}
        onCommit={(lo, hi) => go({
          min_price: lo > boundMin ? String(lo) : undefined,
          max_price: hi < boundMax ? String(hi) : undefined,
        })} />
    </Group>
  );
  const flagGroup = facets.flags.length > 0 && (
    <Group key="flag" title="Product Flag">
      <CheckList options={facets.flags.map(f => ({ slug: f, name: flagLabel(f) }))}
        selected={csvList(query.flag)} onToggle={toggleCsv("flag")} />
    </Group>
  );
  const brandGroup = facets.brands.length > 0 && (
    <Group key="brand" title="Brands">
      <CheckList options={facets.brands} selected={csvList(query.brand)} onToggle={toggleCsv("brand")} />
    </Group>
  );
  const subGroup = showSubcategories && facets.subcategories.length > 0 && (
    <Group key="sub" title="Filter by Category">
      <CheckList options={facets.subcategories} selected={csvList(query.subcategory)} onToggle={toggleCsv("subcategory")} />
    </Group>
  );
  const showGroup = mixed && (
    <Group key="show" title="Show">
      {[["", "All"], ["products", "Products"], ["combos", "Combos"]].map(([v, label]) => (
        <label key={label} className={rowCls}>
          <input type="radio" name="item_type" className={boxCls} checked={(query.item_type ?? "") === v}
            onChange={() => go({ item_type: v || undefined })} />
          {label}
        </label>
      ))}
    </Group>
  );
  // Mixed collections drop the category filter (§5.2); search has its own order.
  const groups = variant === "search"
    ? [flagGroup, priceGroup, brandGroup]
    : [priceGroup, mixed ? null : subGroup, brandGroup, flagGroup, showGroup];

  const active = csvList(query.subcategory).length + csvList(query.brand).length + csvList(query.flag).length
    + (query.min_price || query.max_price ? 1 : 0) + (query.item_type ? 1 : 0);
  const showing = showingText(data.page, data.per_page, data.total, data.items.length);
  const selectCls = "cursor-pointer rounded-md border border-line bg-white px-2.5 py-2 text-[13px] font-medium text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/25";

  return (
    <div className="grid items-start gap-7 lg:grid-cols-[248px_minmax(0,1fr)]">
      <div>
        <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}
          className="mb-3 flex w-full cursor-pointer items-center justify-between rounded-[7px] border border-line bg-white px-4 py-2.5 text-sm font-bold text-ink lg:hidden">
          <span className="flex items-center gap-2"><Icon name="menu" size={17} className="text-primary" /> Filters
            {active > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-extrabold text-white">{active}</span>}</span>
          <Icon name="chevron" size={16} className={`text-muted transition ${filtersOpen ? "rotate-180" : ""}`} />
        </button>
        {/* key remounts slider/accordions when the URL changes under them */}
        <aside key={JSON.stringify(query) + boundMin + boundMax} aria-label="Filters"
          className={`${filtersOpen ? "block" : "hidden"} card px-4 py-1 lg:sticky lg:top-32 lg:block`}>
          {hasFilters(query) && (
            <button type="button" onClick={clearFilters}
              className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-[7px] bg-danger px-3 py-2.5 text-[13px] font-bold text-white transition hover:brightness-95">
              <Icon name="x" size={15} /> Clear All Filters
            </button>
          )}
          {groups}
          {!groups.some(Boolean) && <p className="py-4 text-[13px] text-muted">No filters for this collection yet.</p>}
        </aside>
      </div>

      <div className="min-w-0">
        {variant === "search" && (
          <form className="mb-4 flex max-w-xl items-center overflow-hidden rounded-full border border-line bg-input focus-within:border-primary focus-within:bg-white"
            onSubmit={e => { e.preventDefault(); router.push(toUrl(basePath, keyword.trim() ? { keyword: keyword.trim() } : {})); }}>
            <input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="Search honey, dates, spices…"
              aria-label="Search products" className="w-full bg-transparent px-5 py-2.5 text-sm text-ink outline-none placeholder:text-muted" />
            <button aria-label="Search" className="m-1 flex h-9 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover">
              <Icon name="search" size={18} />
            </button>
          </form>
        )}

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-band px-3.5 py-2.5">
          <p className="text-[13px] text-muted">{showing}</p>
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">Sort By
              <select className={selectCls} value={query.sort ?? "default"}
                onChange={e => go({ sort: e.target.value === "default" ? undefined : e.target.value })}>
                {sorts.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            {showPerPage && (
              <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">Show
                <select className={selectCls} value={query.per_page ?? "16"} aria-label="Products per page"
                  onChange={e => go({ per_page: e.target.value === "16" ? undefined : e.target.value })}>
                  {PER_PAGE_OPTIONS.map(n => <option key={n} value={n}>{n}{n === 16 ? " (Default)" : ""}</option>)}
                </select>
              </label>
            )}
          </div>
        </div>

        {data.items.length ? (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
              {data.items.map(item => <CatalogCard key={`${item.type}-${item.slug}`} item={item} />)}
            </div>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-muted">{showing}</p>
              <Pager basePath={basePath} query={query} page={data.page} pages={data.pages} />
            </div>
          </>
        ) : (
          <div className="card">
            <EmptyState title={emptyTitle} message={emptyMessage}
              action={hasFilters(query) ? undefined : { label: "Browse the Offer Zone", href: "/collections/offer-zone" }} />
            {hasFilters(query) && (
              <p className="-mt-8 pb-12 text-center">
                <button type="button" onClick={clearFilters}
                  className="cursor-pointer rounded-[7px] bg-danger px-4 py-2.5 text-sm font-bold text-white hover:brightness-95">
                  Clear All Filters
                </button>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Brand blurb with Read More (§5.4). */
export function BrandDescription({ text }: { text?: string | null }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const long = text.length > 220;
  return (
    <div className="text-[14.5px] leading-relaxed text-body">
      <p className={!open && long ? "line-clamp-3" : ""}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1.5 cursor-pointer text-[13px] font-bold text-primary hover:underline">
          {open ? "Read Less" : "Read More"}
        </button>
      )}
    </div>
  );
}
