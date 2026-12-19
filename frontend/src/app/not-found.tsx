import { ButtonLink } from "@/components/ui";
import { PackArt } from "@/components/PackArt";

export default function NotFound() {
  return (
    <div className="wrap flex flex-col items-center py-20 text-center">
      <span className="h-44 w-44 overflow-hidden rounded-full"><PackArt title="Lost in the bazar" category="honey" slug="404" /></span>
      <p className="mt-6 text-5xl font-extrabold text-primary">404</p>
      <h1 className="mt-2 text-2xl font-bold text-ink">This shelf is empty</h1>
      <p className="mt-2 max-w-md text-muted">The page you are looking for may have moved, or the product sold out for good. Try the offer zone instead.</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Back to Home</ButtonLink>
        <ButtonLink href="/collections/offer-zone" variant="green">Browse Offers</ButtonLink>
      </div>
    </div>
  );
}
