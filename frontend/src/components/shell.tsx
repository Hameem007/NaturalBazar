"use client";
/** Part 2 store shell: header + autocomplete, dark-green sticky nav (14), footer (5 col),
 *  floating cart / chat / back-to-top, mobile drawer + bottom bar. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/context/StoreContext";
import { suggest } from "@/lib/api";
import { taka } from "@/lib/format";
import type { Product } from "@/lib/types";
import { Icon } from "./icons";
import { Logo, PackArt } from "./PackArt";

export const NAV_ITEMS: { label: string; href: string; external?: boolean; children?: { label: string; href: string }[] }[] = [
  { label: "Offer Zone", href: "/collections/offer-zone" },
  { label: "Combos", href: "/combos" },
  { label: "Honey", href: "/collections/honey", children: [["Sundarban Honey", "sundarban-honey"], ["Black Seed Honey", "black-seed-honey"], ["Lychee Flower Honey", "lychee-flower-honey"], ["African Organic Honey", "african-organic-honey"], ["Sidr Honey", "sidr-honey"], ["Honeycomb", "honeycomb"], ["Honey Sachet Box", "honey-sachet-box"]].map(([label, s]) => ({ label, href: `/collections/honey?subcategory=${s}` })) },
  { label: "Oil & Ghee", href: "/collections/oil-ghee" },
  { label: "Gurr", href: "/collections/gurr" },
  { label: "Dates", href: "/collections/dates", children: [["Ajwa Dates", "ajwa-dates"], ["Medjool Dates", "medjool-dates"], ["Mabroom Dates", "mabroom-dates"], ["Safawi Dates", "safawi-dates"], ["Sukkari Dates", "sukkari-dates"]].map(([label, s]) => ({ label, href: `/collections/dates?subcategory=${s}` })) },
  { label: "Spices", href: "/collections/spices", children: [["Whole Spices", "whole-spices"], ["Basic Spices", "basic-spices"], ["Mixed Spices", "mixed-spices"]].map(([label, s]) => ({ label, href: `/collections/spices?subcategory=${s}` })) },
  { label: "Nuts & Seeds", href: "/collections/nuts-seeds", children: [["Nuts", "nuts"], ["Seeds", "seeds"]].map(([label, s]) => ({ label, href: `/collections/nuts-seeds?subcategory=${s}` })) },
  { label: "Beverage", href: "/collections/beverage", children: [["Tea", "tea"], ["Coffee", "coffee"]].map(([label, s]) => ({ label, href: `/collections/beverage?subcategory=${s}` })) },
  { label: "Rice", href: "/collections/rice" },
  { label: "Flours & Lentils", href: "/collections/flours-lentils", children: [["Flours", "flours"], ["Lentils", "lentils"]].map(([label, s]) => ({ label, href: `/collections/flours-lentils?subcategory=${s}` })) },
  { label: "Certified", href: "/collections/organic-certified" },
  { label: "Pickle", href: "/collections/pickle" },
  // External sister-store slot (demo URL — point this at the real sister site in admin/settings later)
  { label: "Sister Store", href: "https://example.com", external: true },
];
export const STORE = { phone: "+880 9600-000000", phoneHref: "tel:+8809600000000", whatsapp: "https://wa.me/8801700000000", email: "hello@naturalbazar.demo" };

export function SearchBox({ className = "" }: { className?: string }) {
  const [q, setQ] = useState(""); const [items, setItems] = useState<Product[]>([]);
  const [open, setOpen] = useState(false); const router = useRouter(); const timer = useRef<ReturnType<typeof setTimeout>>(null);
  const onChange = (v: string) => {
    setQ(v); if (timer.current) clearTimeout(timer.current);
    if (v.trim().length < 2) { setItems([]); return; }
    timer.current = setTimeout(async () => { setItems(await suggest(v)); setOpen(true); }, 200);
  };
  const go = () => { if (q.trim()) { setOpen(false); router.push(`/search?keyword=${encodeURIComponent(q.trim())}`); } };
  return (
    <div className={`relative ${className}`}>
      <div className="flex items-center overflow-hidden rounded-full border border-line bg-input focus-within:border-primary focus-within:bg-white focus-within:ring-2 focus-within:ring-primary/20">
        <input value={q} onChange={e => onChange(e.target.value)} onFocus={() => items.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onKeyDown={e => e.key === "Enter" && go()}
          placeholder="Search honey, dates, spices…" aria-label="Search products"
          className="w-full bg-transparent px-5 py-2.5 text-sm text-ink outline-none placeholder:text-muted" />
        <button aria-label="Search" onClick={go} className="m-1 flex h-9 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-primary text-white hover:bg-primary-hover"><Icon name="search" size={18} /></button>
      </div>
      {open && items.length > 0 && (
        <ul className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-card-lg border border-line bg-white shadow-pop">
          {items.slice(0, 8).map(p => (
            <li key={p.slug}>
              <Link href={`/products/${p.slug}`} onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2 hover:bg-cream">
                <span className="h-11 w-11 shrink-0 overflow-hidden rounded-md"><PackArt title={p.title} category={p.category_slug} slug={p.slug} /></span>
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{p.title}</span>
                <span className="text-sm font-extrabold text-primary">{taka(p.price)}</span>
              </Link>
            </li>
          ))}
          <li><button onMouseDown={go} className="w-full cursor-pointer bg-band px-3 py-2.5 text-center text-xs font-bold text-primary">SEE ALL RESULTS →</button></li>
        </ul>
      )}
    </div>
  );
}

function HeaderAction({ icon, label, href, onClick, badge }: { icon: string; label: string; href?: string; onClick?: () => void; badge?: number }) {
  const inner = (<>
    <span className="relative"><Icon name={icon} size={23} />
      {!!badge && <span className="absolute -right-2.5 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10.5px] font-extrabold text-white">{badge}</span>}
    </span>
    <span className="hidden max-w-24 truncate text-[11.5px] font-semibold xl:block">{label}</span>
  </>);
  const cls = "flex shrink-0 cursor-pointer flex-col items-center gap-0.5 text-ink transition hover:text-primary";
  return href ? <Link href={href} className={cls} aria-label={label}>{inner}</Link>
    : <button type="button" onClick={onClick} className={cls} aria-label={label}>{inner}</button>;
}

export function Header() {
  const { count, openCart, customer, isLoggedIn } = useStore();
  const [menu, setMenu] = useState(false);
  return (
    <header className="bg-white">
      <div className="wrap flex items-center gap-3 py-3 md:gap-6 md:py-4">
        <button className="cursor-pointer text-ink lg:hidden" aria-label="Open menu" onClick={() => setMenu(true)}><Icon name="menu" size={26} /></button>
        <Link href="/" aria-label="Natural Bazar home" className="shrink-0"><Logo /></Link>
        <SearchBox className="hidden flex-1 md:block" />
        <div className="ml-auto flex items-center gap-4 md:gap-5">
          <span className="hidden md:block"><HeaderAction icon="box" label="Track Order" href="/track-order" /></span>
          <HeaderAction icon="user" label={isLoggedIn ? (customer?.full_name?.split(" ")[0] ?? "My Account") : "Sign In"}
            href={isLoggedIn ? "/account" : "/login"} />
          <span className="hidden sm:block"><HeaderAction icon="heart" label="Wishlist" href="/account/wishlist" /></span>
          <HeaderAction icon="cart" label="Cart" onClick={openCart} badge={count} />
          <span className="group relative hidden md:block">
            <button className="flex cursor-pointer flex-col items-center gap-0.5 text-ink hover:text-primary" aria-label="More">
              <Icon name="menu" size={23} /><span className="hidden items-center text-[11.5px] font-semibold xl:flex">More <Icon name="chevron" size={12} /></span>
            </button>
            <span className="invisible absolute right-0 top-full z-50 w-48 pt-3 opacity-0 transition group-hover:visible group-hover:opacity-100">
              <span className="block overflow-hidden rounded-card border border-line bg-white py-1.5 shadow-pop">
                {[["Wishlists", "/account/wishlist"], ["FAQs", "/page/faq"], ["About Us", "/page/about-us"], ["Track Order", "/track-order"], ["Call Us", STORE.phoneHref], ["WhatsApp", STORE.whatsapp]].map(([l, h]) => (
                  <a key={l} href={h} {...(h.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
                    className="block px-4 py-2 text-[13.5px] text-body hover:bg-cream hover:text-primary">{l}</a>
                ))}
              </span>
            </span>
          </span>
        </div>
      </div>
      <div className="wrap pb-3 md:hidden"><SearchBox /></div>

      {menu && (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-label="Menu">
          <button aria-label="Close menu" className="nb-fade absolute inset-0 cursor-pointer bg-ink/45" onClick={() => setMenu(false)} />
          <aside className="absolute left-0 top-0 flex h-full w-[min(320px,88vw)] flex-col overflow-y-auto bg-white shadow-drawer">
            <div className="flex items-center justify-between border-b border-line p-4"><Logo />
              <button aria-label="Close" className="cursor-pointer" onClick={() => setMenu(false)}><Icon name="x" /></button></div>
            <nav className="p-2">
              {NAV_ITEMS.map(i => (
                <div key={i.label}>
                  <a href={i.href} onClick={() => setMenu(false)} {...(i.external ? { target: "_blank", rel: "noreferrer" } : {})}
                    className="flex items-center justify-between rounded-md px-3 py-2.5 font-semibold text-ink hover:bg-cream hover:text-primary">
                    {i.label}{i.external && <span className="text-xs text-muted">↗</span>}</a>
                  {i.children && <div className="mb-1 ml-4 border-l border-line pl-2">
                    {i.children.map(c => <Link key={c.href} href={c.href} onClick={() => setMenu(false)} className="block rounded px-2 py-1.5 text-[13px] text-muted hover:text-primary">{c.label}</Link>)}
                  </div>}
                </div>
              ))}
              <div className="mt-2 border-t border-line pt-2">
                {[["Track Order", "/track-order"], ["My Account", "/account"], ["Wishlist", "/account/wishlist"], ["FAQ", "/page/faq"]].map(([l, h]) => (
                  <Link key={h} href={h} onClick={() => setMenu(false)} className="block rounded-md px-3 py-2.5 font-semibold text-ink hover:bg-cream">{l}</Link>
                ))}
              </div>
            </nav>
          </aside>
        </div>
      )}
    </header>
  );
}

export function Nav() {
  return (
    <nav className="sticky top-0 z-40 hidden bg-brand shadow-card lg:block" aria-label="Categories">
      <div className="wrap flex items-stretch justify-between">
        {NAV_ITEMS.map(i => (
          <span key={i.label} className="group relative">
            <a href={i.href} {...(i.external ? { target: "_blank", rel: "noreferrer" } : {})}
              className="flex h-12 items-center gap-0.5 whitespace-nowrap px-1 text-[13px] font-semibold text-white/95 transition hover:bg-brand-2 hover:text-white xl:px-2.5 xl:text-[14.5px]">
              {i.label}{i.children && <Icon name="chevron" size={13} className="opacity-70" />}{i.external && <span className="text-[10px] opacity-70">↗</span>}
            </a>
            <span className="absolute inset-x-2 bottom-0 h-[3px] origin-left scale-x-0 rounded-full bg-primary transition group-hover:scale-x-100" />
            {i.children && (
              <span className="invisible absolute left-0 top-full z-50 w-56 opacity-0 transition group-hover:visible group-hover:opacity-100">
                <span className="block overflow-hidden rounded-b-card border border-line bg-white py-1.5 shadow-pop">
                  {i.children.map(c => <Link key={c.href} href={c.href} className="block px-4 py-2 text-[13.5px] text-body hover:bg-cream hover:text-primary">{c.label}</Link>)}
                </span>
              </span>
            )}
          </span>
        ))}
      </div>
    </nav>
  );
}

const FOOTER_COLS: { title: string; links: [string, string][] }[] = [
  { title: "Information", links: [["About Us", "/page/about-us"], ["Contact Us", "/page/contact-us"], ["Company Information", "/page/company-information"], ["Our Stories", "/page/stories"], ["Terms & Conditions", "/page/terms-conditions"], ["Privacy Policy", "/page/privacy-policy"], ["Careers", "/page/careers"]] },
  { title: "Shop By", links: [["Oil & Ghee", "/collections/oil-ghee"], ["Honey", "/collections/honey"], ["Dates", "/collections/dates"], ["Spices", "/collections/spices"], ["Nuts & Seeds", "/collections/nuts-seeds"], ["Beverage", "/collections/beverage"], ["Functional Foods", "/collections/functional-food"]] },
  { title: "Support", links: [["Support Center", "/page/support-center"], ["How to Order", "/page/how-to-order"], ["Order Tracking", "/track-order"], ["Payment", "/page/payment"], ["Shipping", "/page/shipping"], ["FAQ", "/page/faq"]] },
  { title: "Consumer Policy", links: [["Happy Return", "/page/happy-return"], ["Refund Policy", "/page/refund-policy"], ["Exchange", "/page/exchange"], ["Cancellation", "/page/cancellation"], ["Pre-Order", "/page/pre-order"], ["Extra Discount", "/page/extra-discount"]] },
];

export function Footer() {
  return (
    <footer className="mt-4 border-t border-line bg-white">
      <div className="wrap grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-[13.5px] text-muted">Honest pantry staples from Bangladeshi farms — honey, oils, dates and spices, packed carefully and delivered to your door.</p>
          <p className="mt-4 text-[13.5px]">Dhaka, Bangladesh<br />
            <a className="font-semibold text-ink hover:text-primary" href={STORE.phoneHref}>{STORE.phone}</a><br />
            <a className="hover:text-primary" href={`mailto:${STORE.email}`}>{STORE.email}</a></p>
          <div className="mt-4 flex gap-2">
            {["f", "𝕏", "◎"].map(s => <a key={s} href="#" aria-label="Social link (demo)" className="flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-bold text-white hover:bg-primary">{s}</a>)}
          </div>
          <p className="micro-label mt-6">Download App on Mobile:</p>
          <div className="mt-2 flex gap-2">
            {["Google Play", "App Store"].map(s => <a key={s} href="#" className="rounded-lg bg-ink px-3 py-2 text-[11px] font-bold leading-tight text-white"><span className="block text-[8.5px] font-normal opacity-70">GET IT ON</span>{s}</a>)}
          </div>
        </div>
        {FOOTER_COLS.map(c => (
          <nav key={c.title} aria-label={c.title}>
            <h3 className="text-[15px] font-bold text-ink">{c.title}<span className="mt-2 block h-[3px] w-9 rounded-full bg-primary" /></h3>
            <ul className="mt-4 space-y-2.5">
              {c.links.map(([l, h]) => <li key={h}><Link href={h} className="text-[13.5px] text-muted hover:text-primary">{l}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-line bg-band">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-4 pb-20 text-xs text-muted md:pb-4">
          <p>© {new Date().getFullYear()} Natural Bazar. Demo store — original copy and artwork.</p>
          <p className="flex flex-wrap gap-1.5" aria-label="We accept">
            {["Cash on Delivery", "bKash", "Nagad", "Visa", "Mastercard", "Online Payment"].map(p => (
              <span key={p} className="rounded-md border border-line bg-white px-2.5 py-1 font-bold text-body">{p}</span>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}

export function FloatingElements() {
  const { count, total, openCart } = useStore();
  const pathname = usePathname();
  const [top, setTop] = useState(false); const [chat, setChat] = useState(false);
  const [msgs, setMsgs] = useState<{ from: "us" | "you"; text: string }[]>([
    { from: "us", text: "আসসালামু আলাইকুম! How can we help you today?" }]);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    const f = () => setTop(window.scrollY > 600);
    window.addEventListener("scroll", f, { passive: true }); return () => window.removeEventListener("scroll", f);
  }, []);
  const send = () => {
    if (!draft.trim()) return;
    setMsgs(m => [...m, { from: "you", text: draft.trim() },
      { from: "us", text: `Thanks for writing! This is a demo chat — for a real reply call ${STORE.phone} or message us on WhatsApp.` }]);
    setDraft("");
  };
  // Shopper widgets only get in the way of admin tables (they covered the orders "Details" column).
  if (pathname?.startsWith("/admin")) return null;
  return (<>
    <button onClick={openCart} aria-label={`Open cart, ${count} items`}
      className="fixed right-0 top-1/2 z-[60] hidden -translate-y-1/2 cursor-pointer flex-col items-center gap-1 rounded-l-card bg-brand px-2.5 py-3 text-white shadow-pop transition hover:bg-brand-2 md:flex">
      <span className="relative"><Icon name="cart" size={22} />
        {!!count && <span className="absolute -right-2.5 -top-2 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10.5px] font-extrabold">{count}</span>}</span>
      <span className="text-[10px] font-bold uppercase tracking-wide">Cart</span>
      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-extrabold">{taka(total)}</span>
    </button>

    {chat && (
      <section aria-label="Chat" className="nb-fade fixed bottom-24 right-4 z-[70] flex h-[420px] w-[min(340px,calc(100vw-2rem))] flex-col overflow-hidden rounded-card-lg border border-line bg-white shadow-pop md:bottom-24">
        <header className="flex items-center justify-between bg-brand px-4 py-3 text-white">
          <span><b className="block text-sm">Natural Bazar Support</b><span className="text-[11px] opacity-75">Demo chat · typically replies in minutes</span></span>
          <button aria-label="Close chat" className="cursor-pointer" onClick={() => setChat(false)}><Icon name="x" size={18} /></button>
        </header>
        <div className="flex-1 space-y-2 overflow-y-auto bg-band p-3">
          {msgs.map((m, i) => (
            <p key={i} className={`max-w-[85%] rounded-card px-3 py-2 text-[13px] ${m.from === "you" ? "ml-auto bg-primary text-white" : "bg-white text-body shadow-card"}`}>{m.text}</p>
          ))}
        </div>
        <div className="flex gap-2 border-t border-line p-2.5">
          <input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => e.key === "Enter" && send()}
            placeholder="Type a message…" className="input !py-2" aria-label="Chat message" />
          <button onClick={send} className="shrink-0 cursor-pointer rounded-md bg-primary px-3.5 font-bold text-white hover:bg-primary-hover">Send</button>
        </div>
        <a href={STORE.whatsapp} target="_blank" rel="noreferrer" className="bg-whatsapp py-2 text-center text-xs font-bold text-white">Continue on WhatsApp ↗</a>
      </section>
    )}
    <div className="fixed bottom-20 right-4 z-[60] flex flex-col gap-2 md:bottom-5">
      {top && <button aria-label="Back to top" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink shadow-pop hover:text-primary"><Icon name="up" size={19} /></button>}
      <button aria-label="Chat with us" onClick={() => setChat(c => !c)}
        className="flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-whatsapp p-3.5 text-white shadow-pop hover:brightness-95"><Icon name="chat" size={24} /></button>
    </div>
  </>);
}

export function MobileBottomBar() {
  const { count, openCart } = useStore();
  const item = "flex flex-1 cursor-pointer flex-col items-center gap-0.5 py-2 text-[10.5px] font-semibold text-body";
  return (
    <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-[60] flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-pop md:hidden">
      <Link href="/" className={item}><Icon name="home" size={21} />Home</Link>
      <Link href="/collections/offer-zone" className={item}><Icon name="gift" size={21} />Offers</Link>
      <button onClick={openCart} className={`${item} relative`}>
        <span className="relative"><Icon name="cart" size={21} />
          {!!count && <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9.5px] font-extrabold text-white">{count}</span>}</span>Cart
      </button>
      <Link href="/account/wishlist" className={item}><Icon name="heart" size={21} />Wishlist</Link>
      <Link href="/account" className={item}><Icon name="user" size={21} />Account</Link>
    </nav>
  );
}
