import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { PackArt } from "@/components/PackArt";
import { AddComboButton, ComboImage } from "@/components/product/ComboClient";
import { saveText } from "@/components/product/shared";
import { Badge, Breadcrumb } from "@/components/ui";
import { getCombo, getPublicSettings } from "@/lib/api";
import { saveAmount, taka, taka2 } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCombo(slug);
  return data
    ? { title: data.combo.title, description: `${data.combo.title} — ${taka2(data.combo.price)} as one pack at Natural Bazar, cash on delivery.` }
    : { title: "Combo not found" };
}

/** Combo detail (§5.7) — a genuinely different template: Home > Combo Deals >
 * Name, yellow COMBO pill, single image + Full view, items table
 * (SL / Product Name / Quantity), one ADD COMBO TO CART. No stepper, no
 * brand, no tabs or reviews, no related rail. */
export default async function ComboPage({ params }: Props) {
  const { slug } = await params;
  const [data, settings] = await Promise.all([getCombo(slug), getPublicSettings()]);
  if (!data) notFound();
  const c = data.combo;
  const save = saveText(c.price, c.compare_at_price);
  const units = c.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="wrap section">
      <div className="mb-6">
        <Breadcrumb items={[{ label: "Combo Deals", href: "/combos" }, { label: c.title }]} />
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-12">
        <ComboImage key={c.slug} combo={c} />
        <div>
          <Badge tone="combo" className="px-3 py-1 text-[12.5px]">🎁 COMBO</Badge>
          <h1 className="mt-3 text-[26px] font-extrabold uppercase leading-tight text-ink md:text-[32px]">{c.title}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[32px] font-extrabold leading-none text-primary">{taka2(c.price)}</span>
            {!!c.compare_at_price && c.compare_at_price > c.price && (<>
              <span className="text-lg text-muted line-through">{taka2(c.compare_at_price)}</span>
              <Badge tone="save" className="px-3 py-1 text-[13px]">{save}</Badge>
              <span className="text-[13px] font-semibold text-success">You save {taka2(saveAmount(c.price, c.compare_at_price))}</span>
            </>)}
          </div>
          <p className="mt-2 text-[13px] text-muted">
            {units} {units === 1 ? "item" : "items"} in one pack · flat {taka(settings.delivery.flat_charge ?? 70)} delivery · cash on delivery
          </p>

          <h2 className="micro-label mb-2.5 mt-7">What&apos;s in the pack</h2>
          <div className="overflow-hidden rounded-card border border-line">
            <table className="w-full text-[14px]">
              <thead>
                <tr className="bg-brand text-left text-[12px] uppercase tracking-wide text-white">
                  <th className="w-14 px-4 py-3 font-bold">SL</th>
                  <th className="px-4 py-3 font-bold">Product Name</th>
                  <th className="w-28 px-4 py-3 text-center font-bold">Quantity</th>
                </tr>
              </thead>
              <tbody>
                {c.items.map((item, n) => (
                  <tr key={`${item.product_slug}-${n}`} className={n % 2 ? "bg-band" : "bg-white"}>
                    <td className="px-4 py-3 font-semibold text-muted">{n + 1}</td>
                    <td className="px-4 py-3">
                      <Link href={`/products/${item.product_slug}`} className="flex items-center gap-3 font-semibold text-ink hover:text-primary">
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-line">
                          <PackArt title={item.title} category={c.category_slug} slug={item.product_slug} imagePath={item.image_path} />
                        </span>
                        {item.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="inline-flex min-w-9 justify-center rounded-full bg-cream px-2.5 py-1 font-extrabold text-primary">× {item.quantity}</span>
                    </td>
                  </tr>
                ))}
                {!c.items.length && (
                  <tr><td colSpan={3} className="px-4 py-5 text-center text-muted">Pack contents are being finalised — call us and we will walk you through it.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-6"><AddComboButton combo={c} /></div>

          <ul className="mt-7 grid grid-cols-3 gap-2 border-t border-line pt-5 text-center text-[12px] font-medium leading-tight text-muted">
            {([["gift", "Packed as one parcel"], ["box", "Cash on delivery"], ["shield", "Checked before packing"]] as const).map(([icon, label]) => (
              <li key={label} className="flex flex-col items-center gap-1.5"><Icon name={icon} size={20} className="text-brand" />{label}</li>
            ))}
          </ul>
        </div>
      </div>

      {c.description_html && (
        <section className="mt-12 max-w-3xl">
          <h2 className="text-[21px] font-bold text-ink">About this combo
            <span className="mt-2 block h-[3px] w-14 rounded-full bg-primary" /></h2>
          {/* Admin-authored rich text from our own catalog. */}
          <div className="prose-nb mt-4 text-[15px] leading-relaxed text-body"
            dangerouslySetInnerHTML={{ __html: c.description_html }} />
          <p className="mt-3 text-[14px] text-muted">
            Want a different mix? <Link href="/combos" className="font-bold text-primary hover:underline">See the other combo packs →</Link>
          </p>
        </section>
      )}
    </div>
  );
}
