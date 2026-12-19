"use client";
/** Combo detail bits (§5.7): single image + "Full view", one ADD COMBO TO
 * CART button — deliberately no stepper, no Buy Now/WhatsApp/Call grid. */
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { PackArt } from "@/components/PackArt";
import { Badge, Button } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import type { Combo } from "@/lib/types";
import { saveText } from "./shared";

export function ComboImage({ combo: c }: { combo: Combo }) {
  const [full, setFull] = useState(false);
  const save = saveText(c.price, c.compare_at_price);
  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFull(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [full]);
  const art = <PackArt title={c.title} category="combo" slug={c.slug} imagePath={c.image_path} />;

  return (
    <>
      <div className="card relative overflow-hidden bg-cream">
        <div className="aspect-square">{art}</div>
        <span className="absolute left-3 top-3"><Badge tone="combo" className="px-3 py-1 text-[12.5px]">🎁 COMBO</Badge></span>
        {save && (
          <span className="absolute right-3 top-3 flex h-14 w-14 rotate-[8deg] flex-col items-center justify-center rounded-full bg-danger text-center text-[11px] font-extrabold leading-tight text-white shadow-pop">
            {save.replace("Save ", "")}<span className="text-[8.5px]">OFF</span>
          </span>
        )}
        <button type="button" onClick={() => setFull(true)}
          className="absolute bottom-3 right-3 flex cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-xs font-bold text-ink shadow-pop transition hover:text-primary">
          <Icon name="search" size={14} /> Full view
        </button>
      </div>
      {full && (
        <div role="dialog" aria-modal="true" aria-label={`${c.title} — full view`}
          className="nb-fade fixed inset-0 z-[100] flex items-center justify-center bg-ink/80 p-4" onClick={() => setFull(false)}>
          <div className="relative aspect-square w-full max-w-[min(88vh,720px)] overflow-hidden rounded-card-lg bg-cream"
            onClick={e => e.stopPropagation()}>
            {art}
            <button type="button" aria-label="Close full view" onClick={() => setFull(false)}
              className="absolute right-3 top-3 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/95 text-ink shadow-pop hover:text-danger">
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function AddComboButton({ combo: c }: { combo: Combo }) {
  const { addCombo, qtyOf } = useStore();
  const inCart = qtyOf("combo", c.slug);
  return (
    <div>
      <Button className="h-13 w-full py-3.5 text-[15px] font-extrabold uppercase tracking-wide sm:w-auto sm:px-10"
        onClick={() => addCombo(c, 1, { open: true })}>
        <Icon name="cart" size={19} /> Add Combo to Cart
      </Button>
      {inCart > 0 && <p className="mt-2.5 text-[13px] text-muted">{inCart} of this combo already in your cart — adjust the quantity there.</p>}
    </div>
  );
}
