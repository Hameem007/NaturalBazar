import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPage } from "@/lib/api";
import { Breadcrumb } from "@/components/ui";
import { ContactForm } from "./ContactForm";
import { FALLBACK_PAGES, FAQ_ITEMS, PAGE_NAV } from "./fallback-content";

/** Static pages (Part 8): API body first (Admin -> Pages), built-in copy
 *  when the API is down or the body is empty — a footer link is never blank. */

async function load(slug: string) {
  const api = await getPage(slug).catch(() => null);
  const fb = FALLBACK_PAGES[slug];
  if (!api && !fb) return null;
  const body = api?.body_html?.trim();
  const extra = api as (typeof api & { meta_title?: string | null; meta_description?: string | null }) | null;
  return {
    title: api?.title || fb?.title || slug,
    html: body || fb?.html || "",
    fromFallback: !body,
    metaTitle: extra?.meta_title || undefined,
    description: extra?.meta_description || fb?.description,
  };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) return { title: "Page not found" };
  return {
    title: page.metaTitle ?? page.title,
    description: page.description,
    alternates: { canonical: `/page/${slug}` },
    openGraph: { title: `${page.metaTitle ?? page.title} | Natural Bazar`, description: page.description, type: "website" },
  };
}

export default async function StaticPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = await load(slug);
  if (!page) notFound();
  const showFaq = slug === "faq" && page.fromFallback;
  const showForm = slug === "contact-us" || slug === "support-center";

  return (
    <div>
      <div className="bg-brand">
        <div className="wrap py-9 md:py-12">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Natural Bazar</p>
          <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight text-white md:text-[34px]">{page.title}</h1>
          <span className="mt-3 block h-[3px] w-14 rounded-full bg-primary" />
          {page.description && <p className="mt-3 max-w-2xl text-cream/80">{page.description}</p>}
        </div>
      </div>
      <div className="wrap py-6 md:py-9">
        <Breadcrumb items={[{ label: page.title }]} />
        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[240px_1fr]">
          <aside className="card hidden p-4 lg:sticky lg:top-5 lg:block">
            {PAGE_NAV.map(g => (
              <div key={g.group} className="mb-4 last:mb-0">
                <p className="micro-label mb-1.5 px-2 text-muted">{g.group}</p>
                {g.slugs.map(s => (
                  <Link key={s} href={`/page/${s}`} aria-current={s === slug ? "page" : undefined}
                    className={`block rounded-md px-2 py-1.5 text-[13.5px] ${s === slug ? "bg-cream font-bold text-primary-hover" : "text-body hover:bg-band hover:text-primary"}`}>
                    {FALLBACK_PAGES[s].title}
                  </Link>
                ))}
              </div>
            ))}
          </aside>
          <article className="min-w-0 max-w-[760px]">
            {/* Body is owner-edited CMS HTML from our own API (or the built-in
                copy above) — same trust level as product descriptions. */}
            <div className="prose-nb text-[15px] leading-relaxed text-body [&_h3]:text-[17px] [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5"
              dangerouslySetInnerHTML={{ __html: page.html }} />

            {showFaq && (
              <div className="mt-2 space-y-2.5">
                {FAQ_ITEMS.map((f, i) => (
                  <details key={f.q} open={i === 0} className="card group px-5 py-4">
                    <summary className="cursor-pointer list-none font-bold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                      <span className="flex items-start justify-between gap-4">{f.q}
                        <span aria-hidden className="mt-0.5 shrink-0 text-lg font-extrabold leading-none text-primary transition group-open:rotate-45">+</span></span>
                    </summary>
                    <p className="mt-2.5 leading-relaxed text-body">{f.a}</p>
                  </details>
                ))}
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
                  "@context": "https://schema.org", "@type": "FAQPage",
                  mainEntity: FAQ_ITEMS.map(f => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
                }) }} />
              </div>
            )}
            {showForm && <ContactForm />}

            <nav aria-label="More pages" className="mt-10 border-t border-line pt-5 lg:hidden">
              <p className="micro-label mb-2.5">More pages</p>
              <div className="flex flex-wrap gap-1.5">
                {PAGE_NAV.flatMap(g => g.slugs).filter(s => s !== slug).map(s => (
                  <Link key={s} href={`/page/${s}`} className="rounded-full border border-line px-3 py-1.5 text-[12.5px] font-semibold text-body hover:border-primary hover:text-primary">
                    {FALLBACK_PAGES[s].title}
                  </Link>
                ))}
              </div>
            </nav>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-card-lg bg-cream px-5 py-4">
              <p className="text-[13.5px] text-body"><strong className="text-ink">Still stuck?</strong> Call or WhatsApp +8801700000000, 9am–9pm.</p>
              <Link href="/track-order" className="text-[13px] font-bold text-primary hover:underline">Track an order →</Link>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
