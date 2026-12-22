"use client";
/**
 * Part 6 checkout (§5.9, §8): order review, shipping with 88 phone prefix and
 * searchable district/thana, flat-70 delivery from public settings, coupon
 * expander, COD / Online / bKash cards with 50-75-full advance plans, notes
 * max 90, PLACE ORDER -> POST /orders. Deliberate fixes vs the reference:
 * terms start unchecked and are required; removing the last item shows an
 * empty state instead of a stale redirect. Prices shown here are a preview —
 * the backend re-prices from the database and its totals win.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ErrorNote, InfoNote, Panel, PhoneField, SearchableSelect, asList, errMsg, localPhone,
  validBdPhone, type Order,
} from "@/components/checkout/shared";
import { Icon } from "@/components/icons";
import { PackArt } from "@/components/PackArt";
import { Breadcrumb, Button, EmptyState, Field, QuantityStepper, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";
import { DEFAULT_SETTINGS, apiFetch, getDistricts, getPublicSettings } from "@/lib/api";
import { bdt, taka } from "@/lib/format";
import type { District, PublicSettings } from "@/lib/types";

type Method = "cod" | "online" | "bkash";
interface Applied { code: string; discount: number; freeDelivery: boolean; message: string; forSubtotal: number }
interface SavedAddress {
  full_name?: string; phone?: string; email?: string | null; address?: string;
  address_line?: string; district?: string | null; thana?: string | null; is_default?: boolean;
}

export default function CheckoutPage() {
  const { cart, total: subtotal, setQty, removeItem, clearCart, hydrated, customer, isLoggedIn, toast } = useStore();
  const router = useRouter();
  const [settings, setSettings] = useState<PublicSettings>(DEFAULT_SETTINGS);
  const [districts, setDistricts] = useState<District[]>([]);
  const [form, setForm] = useState({ full_name: "", phone: "", email: "", address: "", district: "", thana: "" });
  const [method, setMethod] = useState<Method>("cod");
  const [plan, setPlan] = useState<number | null>(null);
  const [trxid, setTrxid] = useState("");
  const [payerPhone, setPayerPhone] = useState("");
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [coupon, setCoupon] = useState<Applied | null>(null);
  const [couponMsg, setCouponMsg] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [notes, setNotes] = useState("");
  const [terms, setTerms] = useState(false); // proper required checkbox, not pre-checked
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  /** Set once the order exists, so the emptied cart shows "opening your order" instead of the empty-cart screen. */
  const [placed, setPlaced] = useState(false);
  const prefilled = useRef(false);
  const set = (k: keyof typeof form) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  useEffect(() => {
    getPublicSettings().then(setSettings).catch(() => {});
    getDistricts().then(d => setDistricts(Array.isArray(d) ? d : [])).catch(() => {});
  }, []);

  // Prefill once: signed-in profile, then the default saved address if any.
  useEffect(() => {
    if (!hydrated || prefilled.current) return;
    prefilled.current = true;
    if (customer) setForm(f => ({
      ...f, full_name: customer.full_name ?? "", email: customer.email ?? "", phone: localPhone(customer.phone),
    }));
    if (isLoggedIn) apiFetch("/me/addresses")
      .then(d => {
        const list = asList<SavedAddress>(d, "addresses");
        const a = list.find(x => x.is_default) ?? list[0];
        if (a) setForm(f => ({
          full_name: a.full_name || f.full_name, phone: localPhone(a.phone) || f.phone,
          email: a.email || f.email, address: a.address ?? a.address_line ?? "",
          district: a.district ?? "", thana: a.thana ?? "",
        }));
      })
      .catch(() => { /* guest-shaped checkout still works */ });
  }, [hydrated, customer, isLoggedIn]);

  const payments = settings.payments ?? DEFAULT_SETTINGS.payments;
  const enabled = (["cod", "online", "bkash"] as Method[]).filter(m => payments[m]?.enabled !== false);
  const plans = useMemo(() => {
    const p = (settings.advance_plans ?? []).map(Number).filter(n => n > 0 && n <= 100);
    return p.length ? p : [50, 75, 100];
  }, [settings.advance_plans]);

  useEffect(() => { if (!enabled.includes(method) && enabled[0]) setMethod(enabled[0]); },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [enabled.join(","), method]);
  useEffect(() => {
    if (method === "cod") setPlan(null);
    else if (!plan || !plans.includes(plan)) {
      const d = Number(settings.advance_default ?? 0);
      setPlan(plans.includes(d) ? d : plans[0]);
    }
  }, [method, plans, plan, settings.advance_default]);
  // A discount validated against an old subtotal must not silently survive.
  useEffect(() => {
    if (coupon && coupon.forSubtotal !== subtotal) {
      setCoupon(null); setCouponMsg("Your cart changed — please apply the coupon again.");
    }
  }, [subtotal, coupon]);

  const district = districts.find(d => d.name === form.district);
  const flat = Number(settings.delivery?.flat_charge ?? 70);
  const freeAbove = Number((settings.delivery as Record<string, unknown>)?.free_above
    ?? settings.delivery?.free_delivery_min_subtotal ?? 0);
  const delivery = !form.district ? 0
    : coupon?.freeDelivery || (freeAbove > 0 && subtotal >= freeAbove) ? 0
    : (settings.delivery as Record<string, unknown>)?.mode === "district" && district
      ? Number(district.delivery_charge ?? flat) : flat;
  const discount = coupon?.discount ?? 0;
  const grandTotal = Math.max(0, subtotal - discount + delivery);
  const advanceDue = method !== "cod" && plan ? Math.round(grandTotal * plan) / 100 : 0;
  const bkashManual = (payments.bkash?.mode ?? "manual") === "manual";

  async function applyCoupon() {
    const code = couponCode.trim();
    if (!code) { setCouponMsg("Please enter a coupon code."); toast("Please enter a coupon code.", "error"); return; }
    setCouponBusy(true); setCouponMsg("");
    try {
      const r = await apiFetch<{ valid: boolean; discount?: number; free_delivery?: boolean; code?: string; message?: string }>(
        "/coupons/validate", { method: "POST", body: { code, subtotal } });
      if (r?.valid) {
        setCoupon({
          code: r.code ?? code.toUpperCase(), discount: Number(r.discount ?? 0),
          freeDelivery: !!r.free_delivery, message: r.message ?? "Coupon applied.", forSubtotal: subtotal,
        });
        setCouponMsg(r.message ?? "Coupon applied.");
      } else { setCoupon(null); setCouponMsg(r?.message || "This coupon code is not valid."); }
    } catch (e) {
      setCoupon(null);
      setCouponMsg(`${errMsg(e, "Coupon check failed.")} You can still place the order without a coupon.`);
    } finally { setCouponBusy(false); }
  }

  async function placeOrder(e: React.FormEvent) {
    e.preventDefault();
    const fail = (m: string) => { setError(m); toast(m, "error"); window.scrollTo({ top: 0, behavior: "smooth" }); };
    if (!cart.length) return fail("Your cart is empty.");
    if (!form.full_name.trim()) return fail("Please enter your full name.");
    if (!validBdPhone(form.phone)) return fail("Enter an 11-digit Bangladeshi mobile number starting with 01.");
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) return fail("That email address does not look right.");
    if (!form.address.trim()) return fail("Please enter your delivery address.");
    if (!form.district) return fail("Please choose your district so we can work out the delivery charge.");
    if (method !== "cod" && !plan) return fail("Please choose a payment plan.");
    if (method === "bkash" && bkashManual && !trxid.trim())
      return fail("Enter the bKash TrxID from your payment confirmation.");
    if (method === "bkash" && bkashManual && payerPhone && !validBdPhone(payerPhone))
      return fail("The bKash payer number should be an 11-digit mobile number starting with 01.");
    if (!terms) return fail("Please read and accept the Terms & Conditions.");
    setError(""); setPlacing(true);
    try {
      const order = await apiFetch<Order>("/orders", {
        method: "POST",
        body: {
          items: cart.map(i => ({ type: i.type, slug: i.slug, quantity: i.quantity })),
          shipping: {
            full_name: form.full_name.trim(), phone: `+88${form.phone}`,
            email: form.email.trim() || null, address: form.address.trim(),
            district: form.district, thana: form.thana || null,
          },
          payment: {
            method, advance_plan: method === "cod" ? null : plan,
            trxid: method === "bkash" && trxid.trim() ? trxid.trim() : null,
            payer_phone: method === "bkash" && payerPhone ? `+88${payerPhone}` : null,
          },
          coupon_code: coupon?.code ?? null,
          notes: notes.trim() ? notes.trim().slice(0, 90) : null,
        },
      });
      if (!order?.order_number) throw new Error("The server did not return an order number. Please check Track Order or call us before ordering again.");
      try { sessionStorage.setItem("nb_last_order", JSON.stringify(order)); } catch { /* confirmation refetches */ }
      setPlaced(true);
      router.push(`/order-confirmation/${encodeURIComponent(order.order_number)}`);
      clearCart();
    } catch (err) {
      fail(errMsg(err, "Could not place the order. Please make sure the backend is running and try again."));
    } finally { setPlacing(false); }
  }

  if (!hydrated) return <div className="wrap section"><Skeleton className="h-96" /></div>;
  if (placed) return (
    <div className="wrap section" role="status" aria-live="polite">
      <p className="mb-4 text-center font-semibold text-ink">Order placed — opening your confirmation…</p>
      <Skeleton className="mx-auto h-96 max-w-3xl" />
    </div>
  );
  if (!cart.length) return (
    <div className="bg-checkout"><div className="wrap section">
      <Breadcrumb items={[{ label: "Checkout" }]} />
      <div className="mt-5 rounded-card-lg border border-line bg-white">
        <EmptyState title="Your cart is empty" message="There is nothing to check out yet — add a few staples first."
          action={{ label: "Start Shopping", href: "/collections/offer-zone" }} />
      </div>
    </div></div>
  );

  const methodCards: { id: Method; title: string; hint: string; icon: string }[] = [
    { id: "cod", title: "Cash on Delivery", hint: "Pay in cash when your parcel arrives.", icon: "truck" },
    { id: "online", title: "Online Payment", hint: "Card or mobile banking through our payment partner.", icon: "shield" },
    { id: "bkash", title: "bKash", hint: bkashManual ? "Send the advance, then give us the TrxID." : "Pay the advance with bKash.", icon: "phone" },
  ];

  return (
    <div className="bg-checkout">
      <form onSubmit={placeOrder} noValidate className="wrap py-6 md:py-9">
        <Breadcrumb items={[{ label: "Checkout" }]} />
        <h1 className="mb-5 mt-2 text-2xl font-bold text-ink md:text-3xl">Checkout</h1>
        {!isLoggedIn && (
          <p className="mb-5 text-[13px] text-muted">Checking out as a guest is fine.{" "}
            <Link href="/login?next=/checkout" className="font-semibold text-primary hover:underline">Sign in</Link>{" "}
            if you want this order in your account.</p>
        )}
        {error && <div className="mb-5"><ErrorNote>{error}</ErrorNote></div>}

        <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
          <div className="space-y-5">
            <Panel title={`Order Review (${cart.reduce((n, i) => n + i.quantity, 0)})`}>
              <ul className="divide-y divide-line">
                {cart.map(i => (
                  <li key={`${i.type}-${i.slug}`} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-band">
                      <PackArt title={i.title} category={i.type === "combo" ? "combo" : i.category_slug} slug={i.slug} imagePath={i.image_path} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <Link href={i.type === "combo" ? `/combo/${i.slug}` : `/products/${i.slug}`}
                        className="line-clamp-2 text-[13.5px] font-semibold text-ink hover:text-primary">{i.title}</Link>
                      <span className="mt-0.5 block text-xs text-muted">{i.type === "combo" ? "Combo · " : ""}{taka(i.price)} each</span>
                      <span className="mt-2 flex items-center justify-between gap-2">
                        <QuantityStepper boxed value={i.quantity} className="!h-9" onChange={v => setQty(i.type, i.slug, v)} />
                        <span className="flex items-center gap-3">
                          <b className="text-primary">{taka(i.price * i.quantity)}</b>
                          <button type="button" aria-label={`Remove ${i.title}`} onClick={() => removeItem(i.type, i.slug)}
                            className="cursor-pointer text-muted hover:text-danger"><Icon name="trash" size={17} /></button>
                        </span>
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="Shipping Address">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full Name *">
                  <input className="input" required autoComplete="name" placeholder="Your full name"
                    value={form.full_name} onChange={e => set("full_name")(e.target.value)} />
                </Field>
                <Field label="Phone Number *">
                  <PhoneField required value={form.phone} onChange={set("phone")} />
                </Field>
                <Field label="Email (optional)" className="sm:col-span-2">
                  <input className="input" type="email" autoComplete="email" placeholder="you@example.com"
                    value={form.email} onChange={e => set("email")(e.target.value)} />
                </Field>
                <Field label="Address *" className="sm:col-span-2">
                  <textarea className="input min-h-[72px] resize-y" required autoComplete="street-address"
                    placeholder="House, road, area — anything the rider needs"
                    value={form.address} onChange={e => set("address")(e.target.value)} />
                </Field>
                <Field label="District *">
                  <SearchableSelect options={districts.map(d => d.name)} value={form.district}
                    placeholder={districts.length ? "Search district…" : "Loading districts…"}
                    onChange={v => setForm(f => ({ ...f, district: v, thana: "" }))} />
                </Field>
                <Field label="Thana (optional)">
                  <SearchableSelect options={(district?.thanas ?? []).map(t => t.name)} value={form.thana}
                    disabled={!form.district} emptyHint="Choose a district first"
                    placeholder="Search thana…" onChange={set("thana")} />
                </Field>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                <Icon name="truck" size={15} />
                {form.district
                  ? delivery === 0 ? "Delivery is free for this order." : `Delivery to ${form.district}: ${bdt(delivery)}.`
                  : `Flat ${bdt(flat)} delivery across Bangladesh — it appears once you pick a district.`}
              </p>
            </Panel>
          </div>

          <div className="space-y-5">
            <Panel title="Payment Method">
              {enabled.length === 0 && <ErrorNote>Every payment method is switched off in store settings. Please call us to order.</ErrorNote>}
              <div className="space-y-2.5" role="radiogroup" aria-label="Payment method">
                {methodCards.filter(c => enabled.includes(c.id)).map(c => (
                  <button key={c.id} type="button" role="radio" aria-checked={method === c.id}
                    onClick={() => setMethod(c.id)}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-card border-2 p-3.5 text-left transition ${
                      method === c.id ? "border-primary bg-cream" : "border-line bg-white hover:border-primary/50"}`}>
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${method === c.id ? "bg-primary text-white" : "bg-input text-muted"}`}>
                      <Icon name={c.icon} size={19} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-ink">{c.title}</span>
                      <span className="block text-xs text-muted">{c.hint}</span>
                    </span>
                    {method === c.id && <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Icon name="check" size={14} /></span>}
                  </button>
                ))}
              </div>

              {method !== "cod" && (
                <fieldset className="mt-4">
                  <legend className="mb-1 text-[13px] font-bold text-ink">Choose Payment Plan</legend>
                  <p className="bn mb-2.5 text-xs text-muted">অগ্রিম পরিমাণ বেছে নিন — বাকিটা ডেলিভারির সময় দিলেই হবে।</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {plans.map(p => (
                      <label key={p} className={`cursor-pointer rounded-card border-2 p-3 text-center transition ${
                        plan === p ? "border-primary bg-cream" : "border-line hover:border-primary/50"}`}>
                        <input type="radio" name="advance-plan" className="sr-only" checked={plan === p} onChange={() => setPlan(p)} />
                        <span className="block text-[13px] font-bold text-ink">{p === 100 ? "Full Advance" : `${p}% Advance`}</span>
                        <span className="mt-0.5 block text-sm font-extrabold text-primary">{bdt(Math.round(grandTotal * p) / 100)}</span>
                        <span className="block text-[11px] text-muted">{p === 100 ? "nothing left to pay" : `${bdt(grandTotal - Math.round(grandTotal * p) / 100)} on delivery`}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}

              {method === "bkash" && (
                <div className="mt-4 space-y-3">
                  {bkashManual ? (
                    <>
                      <InfoNote>
                        Send <b>{bdt(advanceDue)}</b> to our bKash{" "}
                        {String(payments.bkash?.account_type ?? "merchant")} number{" "}
                        <b className="text-ink">{payments.bkash?.merchant_number || "— set it in Admin › Settings › bKash —"}</b>,
                        then paste the TrxID below. We verify it before confirming your order.
                        {typeof payments.bkash?.instructions === "string" && payments.bkash.instructions ? ` ${payments.bkash.instructions}` : ""}
                      </InfoNote>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="bKash TrxID *">
                          <input className="input uppercase" placeholder="e.g. 9HX7K2LM4P" value={trxid}
                            onChange={e => setTrxid(e.target.value.trim())} />
                        </Field>
                        <Field label="Number you paid from">
                          <PhoneField value={payerPhone} onChange={setPayerPhone} autoComplete="off" />
                        </Field>
                      </div>
                    </>
                  ) : (
                    <InfoNote>
                      {payments.bkash?.configured === false
                        ? "bKash API mode is selected but its keys are not set yet (Admin › Settings › bKash). Your order will be saved as payment pending — no money is taken."
                        : `You will pay ${bdt(advanceDue)} with bKash. The order is saved first and any gateway step is shown on the confirmation page.`}
                    </InfoNote>
                  )}
                </div>
              )}

              {method === "online" && (
                <div className="mt-4">
                  <InfoNote>
                    {payments.online?.configured
                      ? `Online payment via ${String(payments.online?.provider ?? "our gateway")}${payments.online?.sandbox ? " (sandbox)" : ""}: ${bdt(advanceDue)} due now. The order is saved first and the gateway instructions appear on the confirmation page.`
                      : `Online payment (${String(payments.online?.provider ?? "gateway")}) is not configured yet — add its keys in Admin › Settings › Online payment. You can still place this order: it is saved as payment pending, no money is taken, and we will call you to arrange the ${bdt(advanceDue)} advance.`}
                  </InfoNote>
                </div>
              )}
              {method === "cod" && typeof payments.cod?.instructions === "string" && payments.cod.instructions && (
                <div className="mt-4"><InfoNote>{payments.cod.instructions}</InfoNote></div>
              )}
            </Panel>

            <Panel title="Order Summary">
              <div className="mb-4">
                {!couponOpen && !coupon ? (
                  <button type="button" onClick={() => setCouponOpen(true)} className="cursor-pointer text-[13px] font-semibold text-primary hover:underline">
                    Have a coupon? Click here
                  </button>
                ) : (
                  <div>
                    <div className="flex gap-2">
                      <input className="input uppercase" placeholder="Enter Coupon Code" aria-label="Coupon code"
                        value={couponCode} disabled={!!coupon}
                        onChange={e => setCouponCode(e.target.value)}
                        onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } }} />
                      {coupon
                        ? <Button type="button" variant="ghost" onClick={() => { setCoupon(null); setCouponCode(""); setCouponMsg(""); }}>Remove</Button>
                        : <Button type="button" variant="green" disabled={couponBusy} onClick={applyCoupon}>{couponBusy ? "Checking…" : "Apply"}</Button>}
                    </div>
                    {couponMsg && (
                      <p role="status" className={`mt-2 text-[13px] font-medium ${coupon ? "text-success" : "text-danger"}`}>{couponMsg}</p>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <p className="flex justify-between"><span className="text-muted">Subtotal</span><span>{bdt(subtotal)}</span></p>
                {discount > 0 && (
                  <p className="flex justify-between"><span className="text-muted">Coupon {coupon?.code}</span>
                    <span className="font-semibold text-success">− {bdt(discount)}</span></p>
                )}
                <p className="flex justify-between"><span className="text-muted">Delivery Charge</span>
                  <span>{!form.district ? bdt(0) : delivery === 0 ? "Free" : bdt(delivery)}</span></p>
                <p className="flex justify-between border-t border-line pt-2.5 text-[16px] font-bold text-ink">
                  <span>Total</span><span className="text-primary">{bdt(grandTotal)}</span></p>
                {method !== "cod" && plan && (
                  <>
                    <p className="flex justify-between"><span className="text-muted">Advance due now ({plan === 100 ? "full" : `${plan}%`})</span>
                      <b className="text-ink">{bdt(advanceDue)}</b></p>
                    {grandTotal - advanceDue > 0 && (
                      <p className="flex justify-between"><span className="text-muted">Remaining on delivery</span>
                        <span>{bdt(grandTotal - advanceDue)}</span></p>
                    )}
                  </>
                )}
              </div>
              <p className="mt-2 text-[11.5px] text-muted">
                Final totals are worked out by the server from current prices — free-delivery items are applied there too.
              </p>

              <div className="mt-4">
                <Field label="Special Notes (optional)">
                  <textarea className="input min-h-[64px] resize-y" maxLength={90}
                    placeholder="Anything we should know? (max 90 characters)"
                    value={notes} onChange={e => setNotes(e.target.value.slice(0, 90))} />
                </Field>
                <p className={`mt-1 text-right text-[11.5px] ${notes.length >= 90 ? "font-bold text-danger" : "text-muted"}`}
                  aria-live="polite">{notes.length} / 90</p>
              </div>

              <label className="mt-2 flex cursor-pointer items-start gap-2.5 text-[13px] text-body">
                <input type="checkbox" required checked={terms} onChange={e => setTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#f97316]" />
                <span>I have read and agree to the{" "}
                  <Link href="/page/terms-conditions" target="_blank" className="font-semibold text-primary hover:underline">Terms &amp; Conditions</Link>,
                  including the delivery and return policy. *</span>
              </label>

              <button type="submit" disabled={placing || enabled.length === 0}
                className="mt-4 flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[7px] bg-primary text-[15px] font-bold uppercase tracking-wide text-white transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-input disabled:text-muted">
                {placing ? "Placing your order…" : <>Place Order <Icon name="right" size={18} /></>}
              </button>
              <p className="mt-2.5 flex items-center justify-center gap-1.5 text-center text-[11.5px] text-muted">
                <Icon name="shield" size={14} /> We call to confirm every order before it leaves.
              </p>
            </Panel>
          </div>
        </div>
      </form>
    </div>
  );
}
