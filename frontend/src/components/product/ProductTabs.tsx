"use client";
/** Product tabs (§5.5): Description | Customer Reviews (count) | Product
 * Video where present. Reviews = summary bars + list + write-a-review form
 * (POST /products/{slug}/reviews; the API contract carries rating/body/name,
 * so no fake image upload is offered). */
import { useState } from "react";
import { Icon, Stars } from "@/components/icons";
import { Button, Field } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { apiFetch } from "@/lib/api";
import { prettyDate } from "@/lib/format";
import type { Product, Review, ReviewSummary } from "@/lib/types";

const RATING_WORDS: [number, string][] = [
  [5, "Perfect"], [4, "Good"], [3, "Average"], [2, "Not that bad"], [1, "Very poor"],
];

/** Only embed real video URLs (YouTube/Vimeo/mp4); a demo/placeholder URL in
 * settings renders an honest placeholder, never a broken external embed. */
function VideoPanel({ url, title }: { url: string; title: string }) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/)?.[1];
  const vimeo = url.match(/vimeo\.com\/(\d+)/)?.[1];
  const frame = "aspect-video w-full overflow-hidden rounded-card-lg bg-brand";
  if (yt || vimeo)
    return <iframe className={frame} title={`${title} — product video`} allowFullScreen loading="lazy"
      src={yt ? `https://www.youtube-nocookie.com/embed/${yt}` : `https://player.vimeo.com/video/${vimeo}`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture" />;
  if (/\.(mp4|webm)(\?|$)/i.test(url))
    return <video className={frame} src={url} controls preload="metadata" aria-label={`${title} — product video`} />;
  return (
    <div className={`${frame} relative flex flex-col items-center justify-center gap-3 px-6 text-center text-white`}>
      <span aria-hidden className="absolute -right-6 -top-8 text-white/10"><Icon name="leaf" size={150} /></span>
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary shadow-pop">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="white" aria-hidden><path d="M8 5v14l11-7Z" /></svg>
      </span>
      <p className="text-lg font-bold">{title} — product video</p>
      <p className="max-w-md text-sm text-white/75">
        A video slot is configured for this product. Add a YouTube, Vimeo or MP4 link
        in the admin and it will play right here.
      </p>
    </div>
  );
}

function ReviewForm({ slug, onPosted }: { slug: string; onPosted: (r: Review) => void }) {
  const { customer, toast } = useStore();
  const [rating, setRating] = useState(5);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (body.trim().length < 3) { setError("Please write a line or two about the product."); return; }
    setBusy(true); setError("");
    try {
      const res = await apiFetch(`/products/${encodeURIComponent(slug)}/reviews`, {
        method: "POST",
        body: { rating, body: body.trim(), name: name.trim() || customer?.full_name || undefined },
      });
      const review: Review = res?.review ?? res;
      if (review?.status === "pending") { setPending(true); toast("Thanks — your review is awaiting moderation.", "info"); }
      else {
        onPosted({ ...review, id: review?.id ?? Date.now(), rating: review?.rating ?? rating,
          body: review?.body ?? body.trim(),
          name: review?.name ?? review?.customer_name ?? (name.trim() || customer?.full_name || "Natural Bazar customer"),
          created_at: review?.created_at ?? new Date().toISOString() });
        toast("Thanks for the review!");
      }
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your review. Please try again.");
    } finally { setBusy(false); }
  };

  if (pending)
    return <p className="rounded-card bg-cream px-4 py-3.5 text-[13.5px] text-body">
      <strong className="text-ink">Review received.</strong> It will appear here once our team has had a quick look.</p>;

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <h3 className="text-base font-bold text-ink">Write a review</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block"><span className="mb-1.5 block text-[13px] font-semibold text-ink">Your rating</span>
            <select className="input cursor-pointer" value={rating} onChange={e => setRating(Number(e.target.value))}>
              {RATING_WORDS.map(([n, w]) => <option key={n} value={n}>{w} ({n}★)</option>)}
            </select>
          </label>
          <span className="mt-2 flex gap-1">
            {[1, 2, 3, 4, 5].map(n => (
              <button key={n} type="button" aria-label={`${n} stars`} onClick={() => setRating(n)}
                className={`cursor-pointer transition hover:scale-110 ${n <= rating ? "text-primary" : "text-line"}`}>
                <Icon name="star" size={24} fill={n <= rating} />
              </button>
            ))}
          </span>
        </div>
        <Field label="Your name (optional)">
          <input className="input" value={name} onChange={e => setName(e.target.value)} maxLength={80}
            placeholder={customer?.full_name ?? "e.g. Rahim from Chattogram"} autoComplete="name" />
        </Field>
      </div>
      <Field label="Your review">
        <textarea className="input min-h-28 resize-y" value={body} onChange={e => setBody(e.target.value)}
          maxLength={1500} required placeholder="How was the taste, the packing, the delivery?" />
      </Field>
      {error && <p role="alert" className="rounded-md bg-danger/10 px-3.5 py-2.5 text-[13px] font-medium text-danger">{error}</p>}
      <Button type="submit" disabled={busy} className="px-6">{busy ? "Submitting…" : "Submit Review"}</Button>
    </form>
  );
}

export function ProductTabs({ product: p, reviews: initial, summary: initialSummary }: {
  product: Product; reviews: Review[]; summary: ReviewSummary;
}) {
  const [reviews, setReviews] = useState(initial);
  const [summary, setSummary] = useState(initialSummary);
  const tabs = [
    { id: "description", label: "Description" },
    { id: "reviews", label: `Customer Reviews (${summary.count})` },
    ...(p.video_url ? [{ id: "video", label: "Product Video" }] : []),
  ];
  const [tab, setTab] = useState("description");

  const onPosted = (r: Review) => {
    setReviews(list => [r, ...list]);
    setSummary(s => {
      const distribution: Record<string, number> = { ...s.distribution, [r.rating]: (s.distribution[r.rating] ?? 0) + 1 };
      const count = s.count + 1;
      const stars = Object.entries(distribution).reduce((n, [k, v]) => n + Number(k) * v, 0);
      const recommended = (distribution["5"] ?? 0) + (distribution["4"] ?? 0);
      return { distribution, count, average: count ? stars / count : 0,
        recommended_percent: count ? Math.round((recommended / count) * 100) : 0 };
    });
  };

  return (
    <section className="mt-12">
      <div className="flex gap-1 overflow-x-auto border-b border-line" role="tablist" aria-label="Product information">
        {tabs.map(t => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`-mb-px shrink-0 cursor-pointer whitespace-nowrap border-b-[3px] px-4 py-3 text-[15px] font-bold transition ${tab === t.id ? "border-primary text-primary" : "border-transparent text-ink hover:text-primary"}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="py-7">
        {tab === "description" && (
          <div className="max-w-3xl">
            {p.description_html
              // Admin-authored rich text from our own catalog (same trust as the seed).
              ? <div className="prose-nb text-[15px] leading-relaxed text-body" dangerouslySetInnerHTML={{ __html: p.description_html }} />
              : <div className="prose-nb text-[15px] leading-relaxed text-body">
                  <h3>Product Details</h3>
                  <p>{p.title}, packed close to the source and checked before dispatch. Store in a cool, dry place away from direct sunlight, and keep the pack sealed between uses.</p>
                </div>}
            {p.country_of_origin && !/country of origin/i.test(p.description_html ?? "") && (
              <table className="mt-5 w-full max-w-md overflow-hidden rounded-card border border-line text-[13.5px]">
                <tbody>
                  <tr className="border-b border-line"><td className="bg-band px-4 py-2.5 font-bold text-ink">Country of origin</td><td className="px-4 py-2.5">{p.country_of_origin}</td></tr>
                  {p.size_label && <tr><td className="bg-band px-4 py-2.5 font-bold text-ink">Pack size</td><td className="px-4 py-2.5">{p.size_label}</td></tr>}
                </tbody>
              </table>
            )}
          </div>
        )}

        {tab === "reviews" && (
          <div className="grid items-start gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
            <div className="card p-5">
              {summary.count ? (<>
                <div className="flex items-end gap-2">
                  <span className="text-[42px] font-extrabold leading-none text-ink">{summary.average.toFixed(1)}</span>
                  <span className="pb-1 text-muted">/ 5</span>
                </div>
                <div className="mt-2"><Stars value={summary.average} size={18} /></div>
                <p className="mt-2 text-[13px] text-muted">
                  {summary.count} {summary.count === 1 ? "review" : "reviews"} ·{" "}
                  <strong className="text-success">{Math.round(summary.recommended_percent)}% recommended</strong>
                </p>
                <ul className="mt-5 space-y-2">
                  {[5, 4, 3, 2, 1].map(n => {
                    const c = summary.distribution[n] ?? summary.distribution[String(n)] ?? 0;
                    return (
                      <li key={n} className="flex items-center gap-2.5 text-[13px]">
                        <span className="flex w-8 items-center gap-1 font-semibold text-ink">{n}<Icon name="star" size={12} fill className="text-primary" /></span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-input">
                          <span className="block h-full rounded-full bg-primary" style={{ width: `${summary.count ? (c / summary.count) * 100 : 0}%` }} />
                        </span>
                        <span className="w-7 text-right text-muted">{c}</span>
                      </li>
                    );
                  })}
                </ul>
              </>) : (
                <div className="py-2 text-center">
                  <Stars value={0} size={20} />
                  <p className="mt-3 font-bold text-ink">No reviews yet</p>
                  <p className="mt-1 text-[13px] text-muted">Bought this one? Be the first to tell the next kitchen how it was.</p>
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-5">
              {reviews.map(r => {
                const name = r.name ?? r.customer_name ?? "Natural Bazar customer";
                return (
                  <article key={r.id} className="card p-5">
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white">
                        {name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink">{name}</p>
                        <p className="text-xs text-muted">{prettyDate(r.created_at)}</p>
                      </div>
                      <span className="ml-auto shrink-0"><Stars value={r.rating} /></span>
                    </div>
                    <p className="mt-3 text-[14.5px] leading-relaxed text-body">{r.body}</p>
                  </article>
                );
              })}
              <ReviewForm slug={p.slug} onPosted={onPosted} />
            </div>
          </div>
        )}

        {tab === "video" && p.video_url && <div className="max-w-3xl"><VideoPanel url={p.video_url} title={p.title} /></div>}
      </div>
    </section>
  );
}
