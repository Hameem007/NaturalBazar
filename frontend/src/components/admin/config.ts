/** Part 8 admin: section registry + field definitions for the generic CRUD.
 *  One table/form component drives every catalog/CMS resource; adding a
 *  resource is a config entry here, not a new page. API per CONTRACT.md:
 *  GET/POST/PATCH/DELETE /admin/{resource}[/{id}] (admin bearer). */

export type FieldType = "text" | "number" | "boolean" | "textarea" | "select" | "csv" | "json";
export interface FieldDef {
  key: string; label?: string; type?: FieldType; options?: string[];
  required?: boolean; help?: string; wide?: boolean; placeholder?: string;
}
export interface ResourceDef {
  /** route segment under /admin */ slug: string;
  /** API resource under /admin/ */ resource: string;
  label: string; singular: string; blurb: string;
  columns: string[]; fields: FieldDef[];
  searchKeys?: string[];
}

const status: FieldDef = { key: "status", type: "select", options: ["active", "draft", "archived"],
  help: "Only active items are shown in the storefront. Deleting also archives, so order history stays intact." };
const sort: FieldDef = { key: "sort_order", type: "number", label: "Sort order", help: "Lower shows first." };
const active: FieldDef = { key: "is_active", type: "boolean", label: "Active" };
const slugF: FieldDef = { key: "slug", required: true, placeholder: "lower-case-with-dashes",
  help: "Used in the URL. Changing it breaks old links — avoid after launch." };
const FLAGS = "Comma-separated: best_selling, offered_items, new_arrival, free_delivery, pre_order, trending_items, organic_certified, combo_offer";

export const RESOURCES: ResourceDef[] = [
  { slug: "products", resource: "products", label: "Products", singular: "product",
    blurb: "Each pack size is its own product. Give sizes of one item the same product group slug and they appear as size chips on the product page.",
    columns: ["title", "sku", "category_slug", "price", "stock_quantity", "status"],
    searchKeys: ["title", "sku", "slug", "category_slug", "brand_slug"],
    fields: [
      { key: "title", required: true, wide: true }, slugF,
      { key: "sku", label: "SKU", required: true },
      { key: "price", type: "number", required: true, label: "Price (৳)" },
      { key: "compare_at_price", type: "number", label: "Compare-at price (৳)", help: "Higher than price = the storefront shows a Save badge. Blank for none." },
      { key: "stock_quantity", type: "number", label: "Stock quantity", help: "0 shows Stock Out and blocks ordering." },
      { key: "category_slug", required: true, label: "Category slug", placeholder: "honey" },
      { key: "subcategory_slug", label: "Subcategory slug" },
      { key: "brand_slug", label: "Brand slug" },
      { key: "product_group_slug", label: "Product group slug", help: "Same value for every pack size of one item, e.g. sundarban-honey." },
      { key: "size_label", label: "Size label", placeholder: "500g" },
      { key: "size_sort_order", type: "number", label: "Size sort order" },
      { key: "flags", type: "csv", wide: true, help: FLAGS },
      { key: "country_of_origin", label: "Country of origin" },
      { key: "image_path", label: "Image path", help: "Path under the frontend public/ folder, e.g. products/sundarban-honey-500g.jpg. Blank = generated pack art." },
      { key: "gallery", type: "csv", wide: true, label: "Gallery (comma-separated paths)" },
      { key: "video_url", label: "Video URL" },
      { key: "title_bn", label: "Title (Bangla)" },
      status, sort,
      { key: "description_html", type: "textarea", wide: true, label: "Description (HTML)", help: "Simple HTML: <p>, <h3>, <ul><li>." },
    ] },
  { slug: "categories", resource: "categories", label: "Categories", singular: "category",
    blurb: "Top-level categories plus subcategories (set a parent slug). Nav, footer and homepage tiles are all driven from these flags.",
    columns: ["name", "slug", "parent_slug", "sort_order", "show_in_nav", "is_active"],
    fields: [
      { key: "name", required: true }, slugF,
      { key: "parent_slug", label: "Parent slug", help: "Blank = top-level category." },
      { key: "name_bn", label: "Name (Bangla)" },
      { key: "nav_label", label: "Nav label", help: "Short label for the top nav, if different from the name." },
      { key: "tile_label", label: "Homepage tile label" },
      { key: "image_path", label: "Image path" },
      { key: "external_url", label: "External URL", help: "Rarely needed — points the nav item somewhere else." },
      sort,
      { key: "show_in_nav", type: "boolean", label: "Show in nav" },
      { key: "show_in_footer", type: "boolean", label: "Show in footer" },
      { key: "is_featured_tile", type: "boolean", label: "Homepage featured tile" },
      { key: "is_mixed_products_combos", type: "boolean", label: "Mix combos into this category" },
      active,
      { key: "description", type: "textarea", wide: true },
    ] },
  { slug: "brands", resource: "brands", label: "Brands", singular: "brand",
    blurb: "Brands shown on /all-brands, in filters, and on product cards.",
    columns: ["name", "slug", "sort_order", "is_active"],
    fields: [{ key: "name", required: true }, slugF, { key: "logo_path", label: "Logo path" }, sort, active,
      { key: "description", type: "textarea", wide: true }] },
  { slug: "combos", resource: "combos", label: "Combos", singular: "combo",
    blurb: "Bundles sold as one pack at one price. Items reference real products by slug.",
    columns: ["title", "sku", "category_slug", "price", "status"],
    fields: [
      { key: "title", required: true, wide: true }, slugF, { key: "sku", label: "SKU", required: true },
      { key: "price", type: "number", required: true, label: "Price (৳)" },
      { key: "compare_at_price", type: "number", label: "Compare-at price (৳)" },
      { key: "category_slug", label: "Category slug" },
      { key: "image_path", label: "Image path" },
      status, sort,
      { key: "items", type: "json", wide: true, label: "Items (JSON)",
        help: '[{"product_slug":"sundarban-honey-500g","quantity":2}] — slugs must exist; unknown slugs are skipped by the API.' },
      { key: "description_html", type: "textarea", wide: true, label: "Description (HTML)" },
    ] },
  { slug: "coupons", resource: "coupons", label: "Coupons", singular: "coupon",
    blurb: "Codes customers can apply at checkout. Discounts are re-checked on the server when the order is placed.",
    columns: ["code", "discount_type", "discount_value", "min_subtotal", "used_count", "is_active"],
    fields: [
      { key: "code", required: true, placeholder: "WELCOME10" },
      { key: "discount_type", type: "select", options: ["percent", "fixed", "free_delivery"], required: true },
      { key: "discount_value", type: "number", label: "Value (% or ৳)", help: "Ignored for free_delivery." },
      { key: "min_subtotal", type: "number", label: "Minimum subtotal (৳)" },
      { key: "max_discount", type: "number", label: "Max discount cap (৳)", help: "Blank = no cap." },
      { key: "usage_limit", type: "number", label: "Usage limit", help: "Blank = unlimited." },
      active,
    ] },
  { slug: "home-sections", resource: "home-sections", label: "Homepage Sections", singular: "section",
    blurb: "The homepage is built from these rows in sort order — reorder, retitle, or switch a rail off here without touching code.",
    columns: ["sort_order", "key", "section_type", "title", "category_slug", "is_active"],
    fields: [
      { key: "key", required: true, help: "Stable identifier, e.g. honey_rail. Do not rename existing keys casually." },
      { key: "section_type", type: "select", required: true,
        options: ["hero", "categories", "top_selling", "product_carousel", "product_grid", "combos", "banner", "testimonials", "brands"] },
      { key: "title" }, { key: "title_bn", label: "Title (Bangla)" },
      { key: "heading_align", type: "select", options: ["left", "center"] },
      { key: "item_limit", type: "number", label: "Item limit" },
      { key: "category_slug", label: "Category slug", help: "For product rails: which category to pull from." },
      { key: "flag", help: FLAGS },
      { key: "view_all_url", label: "View-all URL", placeholder: "/collections/honey" },
      { key: "background", help: "Optional band colour token/hex." },
      sort, active,
      { key: "config", type: "json", wide: true, label: "Extra config (JSON)", help: "Section-specific extras. {} if unsure." },
    ] },
  { slug: "banners", resource: "banners", label: "Banners", singular: "banner",
    blurb: "Hero slides, side banners and full-width campaign bands.",
    columns: ["placement", "title", "link_url", "sort_order", "is_active"],
    fields: [
      { key: "placement", type: "select", required: true, options: ["hero", "hero_side", "home_full_width"] },
      { key: "title" }, { key: "title_bn", label: "Title (Bangla)" },
      { key: "image_path", label: "Image path", required: true }, { key: "mobile_image_path", label: "Mobile image path" },
      { key: "link_url", label: "Link URL", placeholder: "/collections/honey" },
      sort, active,
    ] },
  { slug: "testimonials", resource: "testimonials", label: "Testimonials", singular: "testimonial",
    blurb: "Customer quotes on the homepage. Only use words a real customer actually said.",
    columns: ["customer_name", "location", "stars", "sort_order", "is_active"],
    fields: [
      { key: "customer_name", required: true }, { key: "location" },
      { key: "stars", type: "number", label: "Stars (1-5)" },
      { key: "avatar_path", label: "Avatar path" }, sort, active,
      { key: "quote", type: "textarea", wide: true, required: true },
    ] },
  { slug: "pages", resource: "pages", label: "Pages", singular: "page",
    blurb: "Static pages served at /page/{slug} (About, FAQ, policies…). If the body is left empty the storefront shows built-in starter copy for known slugs, so nothing renders blank.",
    columns: ["title", "slug", "footer_column", "sort_order", "is_active"],
    fields: [
      { key: "title", required: true }, slugF,
      { key: "footer_column", type: "select", options: ["", "information", "support", "consumer_policy"] },
      sort, active,
      { key: "meta_title", label: "SEO title", wide: true },
      { key: "meta_description", type: "textarea", label: "SEO description", wide: true },
      { key: "body_html", type: "textarea", wide: true, label: "Body (HTML)",
        help: "Simple HTML: <h3>, <p>, <ul><li>, <a>. FAQ tip: one <h3> per question." },
    ] },
];

/** Non-CRUD sections, in sidebar order alongside RESOURCES. */
export const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "returned", "cancelled"];
export const REVIEW_STATUSES = ["pending", "approved", "rejected"];
export const TICKET_STATUSES = ["open", "in_progress", "resolved", "closed"];

export interface NavEntry { slug: string; label: string; group: string }
export const ADMIN_NAV: NavEntry[] = [
  { slug: "", label: "Dashboard", group: "Overview" },
  { slug: "orders", label: "Orders", group: "Sales" },
  { slug: "customers", label: "Customers", group: "Sales" },
  { slug: "reviews", label: "Reviews", group: "Sales" },
  { slug: "tickets", label: "Support Tickets", group: "Sales" },
  ...RESOURCES.filter(r => ["products", "categories", "brands", "combos", "coupons"].includes(r.slug))
    .map(r => ({ slug: r.slug, label: r.label, group: "Catalog" })),
  ...RESOURCES.filter(r => ["home-sections", "banners", "testimonials", "pages"].includes(r.slug))
    .map(r => ({ slug: r.slug, label: r.label, group: "Content" })),
  { slug: "settings", label: "Settings", group: "System" },
];
export const KNOWN_SECTIONS = new Set(ADMIN_NAV.map(n => n.slug).filter(Boolean));
