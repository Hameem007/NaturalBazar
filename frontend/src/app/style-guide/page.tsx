"use client";
import { useState } from "react";
import { ComboCard, ProductCard, TopSellingCard } from "@/components/cards";
import { Stars } from "@/components/icons";
import { BrandLogo, Logo, PackArt } from "@/components/PackArt";
import { Badge, Breadcrumb, Button, EmptyState, Pagination, Price, QuantityStepper, SectionHeading } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { seedCombos, seedProducts } from "@/lib/api";
import { bdt, taka, taka2 } from "@/lib/format";

const COLORS: [string, string][] = [
  ["primary", "#F97316"], ["primary-hover", "#EA580C"], ["brand (dark green)", "#0B2E24"], ["cream", "#FFF7ED"],
  ["save (lime)", "#84CC16"], ["danger", "#E11D2E"], ["combo", "#FACC15"], ["success", "#16A34A"],
  ["whatsapp", "#25D366"], ["call (navy)", "#1E3A5F"], ["ink", "#111827"], ["muted", "#6B7280"], ["line", "#E5E7EB"], ["band", "#F8F9FA"],
];
const H = ({ children }: { children: string }) => <h2 className="micro-label mb-3 mt-10">{children}</h2>;

export default function StyleGuide() {
  const [qty, setQty] = useState(2);
  const { toast } = useStore();
  const discounted = seedProducts.find(p => p.compare_at_price) ?? seedProducts[0];
  const stockOut = seedProducts.find(p => p.stock_quantity <= 0) ?? { ...seedProducts[1], stock_quantity: 0 };
  return (
    <div className="wrap py-10">
      <Breadcrumb items={[{ label: "Style Guide" }]} />
      <h1 className="mt-3 text-[32px] font-bold text-ink">Natural Bazar style guide</h1>
      <p className="text-muted">Part 1 foundation. Hex values estimated from the reference appearance (architecture §2); brand, copy and artwork are original.</p>

      <H>Logo</H><div className="flex gap-8 rounded-card border border-line p-5"><Logo /><BrandLogo name="Padma Organics" slug="padma-organics" /></div>

      <H>Colours</H>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {COLORS.map(([n, hex]) => (
          <div key={n} className="overflow-hidden rounded-card border border-line">
            <div className="h-16" style={{ background: hex }} />
            <p className="p-2 text-xs"><b className="block text-ink">{n}</b>{hex}</p>
          </div>
        ))}
      </div>

      <H>Typography — Inter + Hind Siliguri</H>
      <p className="text-[32px] font-bold text-ink">H1 32 · Premium Dates Collection</p>
      <SectionHeading title="Section heading 26, orange underline" />
      <p lang="bn" className="bn text-2xl font-bold text-ink">খাঁটি মধু, ঘরে বসে — Bengali banner text</p>
      <p className="micro-label mt-2">Micro label · Price Range · Shopping Cart</p>
      <p className="mt-1">Body 14/1.5. Prices: card <b>{taka(800)}</b> · detail <b>{taka2(1215)}</b> · checkout <b>{bdt(70)}</b></p>

      <H>Buttons</H>
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => toast("Added to cart (demo toast)")}>Primary</Button>
        <Button variant="outline">Outlined Add To Cart</Button>
        <Button variant="green">Dark green / Buy Now</Button>
        <Button variant="whatsapp">WhatsApp</Button>
        <Button variant="call">Call Now</Button>
        <Button variant="ghost">Ghost</Button>
        <Button disabled>Stock Out</Button>
        <Button variant="danger" onClick={() => toast("Something went wrong", "error")}>Error toast</Button>
      </div>

      <H>Badges, price, stepper, stars</H>
      <div className="flex flex-wrap items-center gap-4">
        <Badge>Best Selling</Badge><Badge tone="save">Save ৳200</Badge><Badge tone="combo">COMBO</Badge>
        <Badge tone="danger">20% OFF</Badge><Badge>PRE ORDER</Badge>
        <Price price={800} compare={1000} /><Price price={1215} compare={1450} format="detail" />
        <QuantityStepper value={qty} onChange={setQty} className="w-36" />
        <QuantityStepper boxed value={qty} onChange={setQty} className="w-32" />
        <Stars value={4.5} />
      </div>

      <H>Inputs</H>
      <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
        <input className="input" placeholder="Full name" /><input className="input !rounded-full !bg-input" placeholder="Search honey, dates…" />
        <select className="input"><option>Dhaka</option><option>Chattogram</option></select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#F97316]" defaultChecked /> Best Selling</label>
      </div>

      <H>Cards (live cart state)</H>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <ProductCard product={discounted} /><ProductCard product={stockOut} /><ComboCard combo={seedCombos[0]} />
        <div className="overflow-hidden rounded-card border border-line"><PackArt title="Sundarban Honey" category="honey" slug="sg" sizeLabel="500g" /></div>
      </div>
      <div className="mt-5 max-w-md"><TopSellingCard product={discounted} /></div>

      <H>Pack art by category (original SVG placeholders)</H>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {["honey", "oil-ghee", "gurr", "dates", "spices", "nuts-seeds", "beverage", "rice", "flours-lentils", "organic-certified", "pickle", "combo"].map(c => (
          <div key={c} className="overflow-hidden rounded-card border border-line"><PackArt title={c.replace(/-/g, " ")} category={c} slug={c} sizeLabel="500g" /></div>
        ))}
      </div>

      <H>Pagination & empty state</H>
      <Pagination page={3} pages={9} hrefFor={p => `/style-guide?page=${p}`} />
      <div className="mt-4 rounded-card border border-line"><EmptyState title="Sorry! No Products Found" message="Try a different keyword or clear your filters." action={{ label: "Clear All Filters", href: "/style-guide" }} /></div>
    </div>
  );
}
