import type { Metadata } from "next";
import { ComboCard } from "@/components/cards";
import { PageHeader } from "@/components/catalog/Catalog";
import { EmptyState } from "@/components/ui";
import { getCombos } from "@/lib/api";

export const metadata: Metadata = {
  title: "Combo Products",
  description: "Family packs and seasonal bundles from Natural Bazar — one pack, one price, cash on delivery.",
};

/** Combo list (§5.7): H1, no sidebar, no sort, decimal prices, View Details. */
export default async function CombosPage() {
  const { items } = await getCombos();
  return (
    <div className="wrap section">
      <PageHeader title="Combo Products" crumbs={[{ label: "Combo Deals" }]}
        intro="The packs our regulars ask for by name — winter gurr, family honey, the full pantry reset. One pack, one price, no arithmetic at checkout." />
      {items.length ? (
        <div className="rounded-card-lg bg-cream p-4 md:p-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {items.map(c => <ComboCard key={c.slug} combo={c} />)}
          </div>
        </div>
      ) : (
        <div className="card"><EmptyState title="No combos right now"
          message="The next seasonal bundle is being packed. The Offer Zone has the current savings."
          action={{ label: "Browse the Offer Zone", href: "/collections/offer-zone" }} /></div>
      )}
    </div>
  );
}
