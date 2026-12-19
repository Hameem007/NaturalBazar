/** Shapes exactly per ../../CONTRACT.md (snake_case, as the API returns them). */

export interface Product {
  id: number; sku: string; slug: string; title: string; size_label: string | null;
  product_group_slug: string | null; category_slug: string; subcategory_slug: string | null;
  brand_slug: string | null; brand_name: string | null;
  price: number; compare_at_price: number | null; stock_quantity: number;
  flags: string[]; description_html: string | null; country_of_origin: string | null;
  video_url: string | null; image_path: string | null; gallery: string[];
  rating_average: number; rating_count: number;
  status?: string; size_sort_order?: number;
}
export interface ComboItem { product_slug: string; title: string; quantity: number; price?: number; image_path?: string | null }
export interface Combo {
  id: number; sku: string; slug: string; title: string; category_slug: string | null;
  price: number; compare_at_price: number | null; image_path: string | null;
  description_html: string | null; items: ComboItem[]; status?: string; flags?: string[];
}
export type CatalogItem = ({ type: "product" } & Product) | ({ type: "combo" } & Combo);

export interface Category {
  id?: number; slug: string; name: string; parent_slug: string | null; sort_order: number;
  show_in_nav?: boolean; show_in_footer?: boolean; is_mixed_products_combos?: boolean;
  is_featured_tile?: boolean; tile_label?: string | null; nav_label?: string | null;
  image_path?: string | null; children: Category[];
}
export interface Brand { id?: number; slug: string; name: string; logo_path?: string | null; description?: string | null; sort_order?: number; product_count?: number }
export interface Banner { id?: number; placement: string; title: string | null; title_bn?: string | null; image_path: string | null; link_url: string | null; sort_order: number }
export interface Testimonial { id?: number; customer_name: string; location?: string | null; stars: number; quote: string; avatar_path?: string | null; sort_order?: number }
export interface HomeSection {
  id?: number; key: string; section_type: string; title: string | null; heading_align?: string;
  item_limit?: number; category_slug?: string | null; flag?: string | null;
  view_all_url?: string | null; background?: string | null; sort_order: number;
  config?: Record<string, unknown>; is_active?: boolean;
}
export interface HomeData {
  sections: HomeSection[]; banners: Banner[]; categories: Category[]; brands: Brand[];
  top_selling: Product[]; combos: Combo[]; testimonials: Testimonial[];
  rails: { honey: Product[]; dates: Product[]; cooking: Product[]; "organic-certified": Product[]; [k: string]: Product[] };
  just_for_you: { items: Product[]; total: number };
}
export interface FacetOption { slug: string; name: string; count?: number }
export interface Facets { price: { min: number; max: number }; brands: FacetOption[]; flags: string[]; subcategories: FacetOption[] }
export interface ListResponse {
  items: CatalogItem[]; total: number; page: number; per_page: number; pages: number; facets: Facets;
}
export interface CollectionResponse extends ListResponse { category: Category | null }
export type SearchResponse = ListResponse & { keyword?: string };

export interface Review {
  id: number; rating: number; body: string; name?: string | null; customer_name?: string | null;
  status?: string; created_at?: string | null; images?: string[];
}
export interface ReviewSummary { average: number; count: number; recommended_percent: number; distribution: Record<string, number> }
export interface ProductDetail {
  product: Product; siblings: Product[]; related: Product[];
  frequently_bought_together: Product[]; reviews: Review[]; review_summary: ReviewSummary;
}
export interface ComboDetail { combo: Combo; related: Combo[] }
export interface BrandResponse { brand: Brand; items: CatalogItem[]; total: number; page: number; per_page: number; pages: number }
export interface District { id: number; name: string; delivery_charge: number; thanas: { id: number; name: string }[] }
export interface PageContent { slug: string; title: string; body_html: string | null; footer_column?: string | null }

export interface PublicSettings {
  store: { name?: string; tagline?: string; phone?: string; whatsapp?: string; email?: string; address?: string; [k: string]: unknown };
  delivery: { flat_charge: number; free_delivery_min_subtotal?: number | null; [k: string]: unknown };
  payments: {
    cod: { enabled: boolean; [k: string]: unknown };
    bkash: { enabled: boolean; mode?: string; merchant_number?: string; [k: string]: unknown };
    online: { enabled: boolean; provider?: string; [k: string]: unknown };
  };
  advance_plans: number[];
  auth: { otp_enabled: boolean; google_enabled: boolean; [k: string]: unknown };
  chat: Record<string, unknown>; analytics: Record<string, unknown>;
  [k: string]: unknown;
}

export interface CartItem {
  type: "product" | "combo"; slug: string; title: string; price: number;
  image_path: string | null; quantity: number; category_slug?: string | null;
}
export interface Customer { id: number; full_name: string; email: string | null; phone: string | null; role: string }
export interface AuthSession { token: string; customer: Customer }

export interface CollectionParams {
  subcategory?: string; brand?: string; flag?: string;
  min_price?: number | string; max_price?: number | string;
  item_type?: "all" | "products" | "combos" | string;
  sort?: string; page?: number | string; per_page?: number | string;
}
export interface SearchParams extends Omit<CollectionParams, "subcategory" | "item_type"> { keyword?: string }
