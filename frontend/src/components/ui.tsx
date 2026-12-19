"use client";
/** Part 1 primitives — later builders import from "@/components/ui". */
import Link from "next/link";
import { bdt, taka, taka2 } from "@/lib/format";
import { Icon } from "./icons";

type Variant = "primary" | "outline" | "green" | "whatsapp" | "call" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-white hover:bg-primary-hover",
  outline: "border border-primary bg-white text-primary hover:bg-primary hover:text-white",
  green: "bg-brand text-white hover:bg-brand-2",
  whatsapp: "bg-whatsapp text-white hover:brightness-95",
  call: "bg-call text-white hover:brightness-110",
  ghost: "border border-line bg-white text-ink hover:border-primary hover:text-primary",
  danger: "bg-danger text-white hover:brightness-95",
};
export function Button({ variant = "primary", className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...p} className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-[7px] px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:bg-input disabled:text-muted ${VARIANTS[variant]} ${className}`} />;
}
export function ButtonLink({ variant = "primary", className = "", ...p }: React.ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link {...p} className={`inline-flex items-center justify-center gap-2 rounded-[7px] px-4 py-2.5 text-sm font-semibold transition ${VARIANTS[variant]} ${className}`} />;
}

export function Badge({ tone = "primary", children, className = "" }: { tone?: "primary" | "save" | "combo" | "danger" | "green"; children: React.ReactNode; className?: string }) {
  const tones = { primary: "bg-primary text-white", save: "bg-save text-white", combo: "bg-combo text-ink", danger: "bg-danger text-white", green: "bg-brand text-white" };
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-[3px] text-[11.5px] font-bold leading-tight ${tones[tone]} ${className}`}>{children}</span>;
}

/** format: "card" whole ৳ · "detail" ৳2dec · "bdt" checkout text */
export function Price({ price, compare, format = "card", className = "" }: {
  price: number; compare?: number | null; format?: "card" | "detail" | "bdt"; className?: string;
}) {
  const f = format === "card" ? taka : format === "detail" ? taka2 : bdt;
  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <span className="text-[17px] font-extrabold text-primary">{f(price)}</span>
      {!!compare && compare > price && <span className="text-sm text-muted line-through">{f(compare)}</span>}
    </span>
  );
}

export function QuantityStepper({ value, onChange, boxed = false, className = "", min = 0, max = 99 }: {
  value: number; onChange: (v: number) => void; boxed?: boolean; className?: string; min?: number; max?: number;
}) {
  const btn = "flex h-full flex-1 cursor-pointer items-center justify-center px-3 text-lg font-bold disabled:opacity-40";
  return (
    <span className={`inline-flex h-[42px] items-stretch overflow-hidden rounded-[7px] font-bold ${boxed ? "border border-line bg-white text-ink" : "bg-primary text-white"} ${className}`}>
      <button type="button" aria-label="Decrease quantity" className={btn} disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span className="flex min-w-8 items-center justify-center text-[15px]">{value}</span>
      <button type="button" aria-label="Increase quantity" className={btn} disabled={value >= max} onClick={() => onChange(Math.min(max, value + 1))}>+</button>
    </span>
  );
}

export function SectionHeading({ title, align = "left", viewAll, viewAllLabel = "VIEW ALL", icon }: {
  title: string; align?: "left" | "center"; viewAll?: string | null; viewAllLabel?: string; icon?: string;
}) {
  const h = (
    <h2 className={`text-[21px] font-bold leading-tight text-ink md:text-[26px] ${align === "center" ? "text-center" : ""}`}>
      <span className={`flex items-center gap-2 ${align === "center" ? "justify-center" : ""}`}>
        {icon && <Icon name={icon} size={24} className="text-primary" />}{title}
      </span>
      <span className={`mt-2 block h-[3px] w-14 rounded-full bg-primary ${align === "center" ? "mx-auto" : ""}`} />
    </h2>
  );
  return viewAll ? (
    <div className="mb-5 flex items-end justify-between gap-4">{h}
      <Link href={viewAll} className="shrink-0 text-xs font-bold tracking-wide text-primary hover:underline">{viewAllLabel} →</Link></div>
  ) : <div className="mb-5">{h}</div>;
}

export function Breadcrumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
      <Link href="/" className="hover:text-primary">Home</Link>
      {items.map((i, n) => (
        <span key={n}> <span className="mx-1">›</span>{" "}
          {i.href ? <Link href={i.href} className="hover:text-primary">{i.label}</Link> : <span className="font-medium text-ink">{i.label}</span>}
        </span>
      ))}
    </nav>
  );
}

/** hrefFor(page) keeps filter query params — the caller builds the URL. */
export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1)
    .filter(p => p === 1 || p === pages || Math.abs(p - page) <= 2);
  const cls = "rounded-md border border-line px-3 py-1.5 text-sm text-ink hover:border-primary hover:text-primary";
  return (
    <nav className="flex flex-wrap items-center gap-1.5" aria-label="Pages">
      {page > 1 && <Link className={cls} href={hrefFor(page - 1)}>‹</Link>}
      {nums.map((p, i) => (
        <span key={p} className="flex items-center gap-1.5">
          {i > 0 && nums[i - 1] < p - 1 && <span className="text-muted">…</span>}
          <Link href={hrefFor(p)} aria-current={p === page ? "page" : undefined}
            className={p === page ? "rounded-md border border-primary bg-primary px-3 py-1.5 text-sm font-bold text-white" : cls}>{p}</Link>
        </span>
      ))}
      {page < pages && <Link className={cls} href={hrefFor(page + 1)}>›</Link>}
    </nav>
  );
}

export function EmptyState({ title, message, action }: { title: string; message?: string; action?: { label: string; href: string } }) {
  return (
    <div className="flex flex-col items-center px-5 py-14 text-center">
      <span className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-cream text-primary"><Icon name="leaf" size={36} /></span>
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-muted">{message}</p>}
      {action && <ButtonLink href={action.href} className="mt-5">{action.label}</ButtonLink>}
    </div>
  );
}

export const Field = ({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) => (
  <label className={`block ${className}`}><span className="mb-1.5 block text-[13px] font-semibold text-ink">{label}</span>{children}</label>
);
export const Skeleton = ({ className = "" }: { className?: string }) => <div className={`animate-pulse rounded-card bg-input ${className}`} />;
