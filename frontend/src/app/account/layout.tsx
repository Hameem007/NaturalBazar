"use client";
/** Part 7 account shell + auth guard: every /account/* page redirects to
 *  /login?next=… when signed out. The reference account drawer rendered
 *  blank (§5.11) — this sidebar is built properly instead. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/icons";
import { Breadcrumb, Skeleton } from "@/components/ui";
import { useStore } from "@/context/StoreContext";

const NAV = [
  { href: "/account", label: "Dashboard", icon: "home" },
  { href: "/account/orders", label: "My Orders", icon: "box" },
  { href: "/account/wishlist", label: "Wishlist", icon: "heart" },
  { href: "/account/addresses", label: "Addresses", icon: "truck" },
  { href: "/account/tickets", label: "Support Tickets", icon: "chat" },
  { href: "/account/profile", label: "Profile & Password", icon: "user" },
  { href: "/track-order", label: "Track Order", icon: "search" },
];

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const { hydrated, isLoggedIn, customer, logout, toast } = useStore();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (hydrated && !isLoggedIn)
      router.replace(`/login?next=${encodeURIComponent(pathname || "/account")}`);
  }, [hydrated, isLoggedIn, pathname, router]);

  if (!hydrated || !isLoggedIn) return (
    <div className="wrap section" aria-busy="true">
      <Skeleton className="h-8 w-56" /><Skeleton className="mt-5 h-80" />
      <p className="sr-only">Checking your sign-in…</p>
    </div>
  );

  const active = (href: string) =>
    href === "/account" ? pathname === "/account" : pathname?.startsWith(href);

  return (
    <div className="bg-band">
      <div className="wrap py-6 md:py-9">
        <Breadcrumb items={[{ label: "My Account", href: pathname === "/account" ? undefined : "/account" },
          ...(pathname === "/account" ? [] : [{ label: NAV.find(n => active(n.href))?.label ?? "Account" }])]} />
        <div className="mt-4 grid items-start gap-5 lg:grid-cols-[250px_1fr]">
          <aside className="overflow-hidden rounded-card-lg border border-line bg-white shadow-card">
            <div className="bg-brand px-5 py-5 text-white">
              <span className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-lg font-extrabold">
                {(customer?.full_name ?? "N").trim().charAt(0).toUpperCase()}
              </span>
              <p className="truncate font-bold">{customer?.full_name}</p>
              <p className="truncate text-xs text-white/70">{customer?.email || customer?.phone || ""}</p>
              {customer?.role === "admin" && (
                <Link href="/admin" className="mt-2.5 inline-block rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25">
                  Open Admin →
                </Link>
              )}
            </div>
            <nav className="no-scrollbar flex overflow-x-auto p-2 lg:flex-col" aria-label="Account">
              {NAV.map(n => (
                <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2.5 text-[13.5px] font-semibold transition ${
                    active(n.href) ? "bg-cream text-primary" : "text-body hover:bg-band hover:text-ink"}`}>
                  <Icon name={n.icon} size={17} /> {n.label}
                </Link>
              ))}
              <button type="button"
                onClick={() => { logout(); toast("Signed out. Your cart stays on this device.", "info"); router.push("/"); }}
                className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-md px-3 py-2.5 text-left text-[13.5px] font-semibold text-danger transition hover:bg-danger/5 lg:mt-1 lg:border-t lg:border-line lg:pt-3.5">
                <Icon name="x" size={17} /> Logout
              </button>
            </nav>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
