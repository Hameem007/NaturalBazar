/** Price formatting rules (architecture §4.3): cards whole taka, detail 2 decimals, checkout BDT. */
const nf = (d: number) => new Intl.NumberFormat("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const taka = (n: number) => `৳${nf(0).format(Math.round(n))}`;            // ৳800  (cards, cart)
export const taka2 = (n: number) => `৳${nf(2).format(n)}`;                       // ৳800.00 (PDP, combos)
export const bdt = (n: number) => `${nf(2).format(n)} BDT`;                      // 70.00 BDT (checkout)
export const saveAmount = (price: number, compare?: number | null) =>
  compare && compare > price ? compare - price : 0;
export const savePercent = (price: number, compare?: number | null) =>
  compare && compare > price ? Math.round(((compare - price) / compare) * 100) : 0;
export const FLAG_LABELS: Record<string, string> = {
  best_selling: "Best Selling", offered_items: "Offered Items", new_arrival: "New Arrival",
  free_delivery: "Free Delivery", pre_order: "PRE ORDER", trending_items: "Trending",
  organic_certified: "Organic Certified", combo_offer: "Combo Offer",
};
export const flagLabel = (f: string) => FLAG_LABELS[f] ?? f.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());
export const prettyDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
