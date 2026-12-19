import { USE_PHOTOS, imageUrl } from "@/lib/images";

/**
 * Original SVG pack-shot placeholder art (no third-party photos/branding).
 * Shape + palette follow the category; label carries the real title/size, so
 * every slot reads like a product shot until photos land in public/images/
 * (then flip USE_PHOTOS in lib/images.ts — no component changes).
 */
const PALETTES: Record<string, { bg: string; deep: string; main: string; soft: string; shape: string }> = {
  honey: { bg: "#FFF3D6", deep: "#92400E", main: "#D97706", soft: "#FBBF24", shape: "jar" },
  "oil-ghee": { bg: "#FEF3C7", deep: "#713F12", main: "#B45309", soft: "#F59E0B", shape: "bottle" },
  gurr: { bg: "#FDE8D7", deep: "#7C2D12", main: "#C2410C", soft: "#FB923C", shape: "box" },
  dates: { bg: "#F3E2D3", deep: "#451A03", main: "#78350F", soft: "#B45309", shape: "box" },
  spices: { bg: "#FEE2E2", deep: "#7F1D1D", main: "#B91C1C", soft: "#F97316", shape: "pouch" },
  "nuts-seeds": { bg: "#ECFCCB", deep: "#365314", main: "#4D7C0F", soft: "#A3E635", shape: "pouch" },
  beverage: { bg: "#DCFCE7", deep: "#052E16", main: "#166534", soft: "#4ADE80", shape: "box" },
  rice: { bg: "#F1F5E9", deep: "#3F6212", main: "#65A30D", soft: "#D9F99D", shape: "sack" },
  "flours-lentils": { bg: "#FEF9C3", deep: "#713F12", main: "#A16207", soft: "#FDE047", shape: "sack" },
  "organic-certified": { bg: "#DCFCE7", deep: "#0B2E24", main: "#15803D", soft: "#86EFAC", shape: "jar" },
  "functional-food": { bg: "#E0E7FF", deep: "#312E81", main: "#4338CA", soft: "#A5B4FC", shape: "jar" },
  pickle: { bg: "#FFEDD5", deep: "#7C2D12", main: "#EA580C", soft: "#FDBA74", shape: "jar" },
  combo: { bg: "#FFF7ED", deep: "#0B2E24", main: "#F97316", soft: "#FACC15", shape: "gift" },
};
const fallback = { bg: "#FFF7ED", deep: "#0B2E24", main: "#F97316", soft: "#FDBA74", shape: "pouch" };
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 7);

function lines(title: string, size?: string | null) {
  const t = (size ? title.replace(size, "") : title).replace(/\s+/g, " ").trim();
  const words = t.split(" "); const out: string[] = []; let cur = "";
  for (const w of words) { if ((cur + " " + w).trim().length > 15 && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); }
  if (cur) out.push(cur);
  return out.slice(0, 3);
}

export function PackArt({ title, category, slug = "", sizeLabel, imagePath, className = "", bare = false }: {
  title: string; category?: string | null; slug?: string; sizeLabel?: string | null;
  imagePath?: string | null; className?: string; bare?: boolean;
}) {
  if (USE_PHOTOS && imagePath)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl(imagePath)} alt={title} className={`h-full w-full object-cover ${className}`} />;
  const p = PALETTES[category ?? ""] ?? fallback;
  const h = hash(slug || title);
  const label = lines(title, sizeLabel);
  const labelY = p.shape === "bottle" ? 218 : 205;
  return (
    <svg viewBox="0 0 400 400" role="img" aria-label={title} className={`h-full w-full ${className}`}>
      {!bare && <rect width="400" height="400" fill={p.bg} />}
      <circle cx="200" cy="198" r="132" fill="#fff" opacity=".55" />
      <circle cx="200" cy="198" r="132" fill="none" stroke={p.soft} strokeWidth="2" strokeDasharray="3 7" />
      {[0, 1, 2].map(i => (
        <path key={i} d="M0 0C14-4 24-16 26-32 12-30 2-18 0 0Z" fill="#15803D" opacity={0.5 + i * 0.15}
          transform={`translate(${78 + i * 16 + (h % 9)} ${318 - i * 10}) rotate(${-24 + i * 26}) scale(${1 + i * 0.18})`} />
      ))}
      <ellipse cx="200" cy="336" rx="92" ry="12" fill={p.deep} opacity=".14" />

      {p.shape === "jar" && (<>
        <rect x="138" y="66" width="124" height="30" rx="8" fill={p.deep} />
        <rect x="138" y="66" width="124" height="9" rx="4" fill="#fff" opacity=".25" />
        <path d="M146 96h108c14 10 20 24 20 44v158a28 28 0 0 1-28 28h-92a28 28 0 0 1-28-28V140c0-20 6-34 20-44Z" fill={p.main} />
        <path d="M146 96h108c8 6 13 13 16 22H130c3-9 8-16 16-22Z" fill={p.soft} />
        <rect x="140" y="128" width="17" height="178" rx="8" fill="#fff" opacity=".28" />
      </>)}
      {p.shape === "bottle" && (<>
        <rect x="182" y="42" width="36" height="26" rx="5" fill={p.deep} />
        <path d="M186 68h28v34c26 12 40 34 40 66v132a26 26 0 0 1-26 26h-56a26 26 0 0 1-26-26V168c0-32 14-54 40-66Z" fill={p.main} />
        <rect x="158" y="150" width="14" height="158" rx="7" fill="#fff" opacity=".3" />
      </>)}
      {p.shape === "pouch" && (<>
        <path d="M128 84h144l10 224a18 18 0 0 1-18 18H136a18 18 0 0 1-18-18Z" fill={p.main} />
        <rect x="128" y="84" width="144" height="20" fill={p.deep} />
        {Array.from({ length: 9 }).map((_, i) => <rect key={i} x={140 + i * 15} y="88" width="4" height="12" rx="2" fill="#fff" opacity=".35" />)}
        <path d="M128 300h144l2 26H126Z" fill={p.deep} opacity=".25" />
      </>)}
      {p.shape === "sack" && (<>
        <path d="M150 78c16-14 84-14 100 0l14 36c10 60 12 140 4 198a20 20 0 0 1-20 16h-96a20 20 0 0 1-20-16c-8-58-6-138 4-198Z" fill={p.main} />
        <path d="M142 112h116" stroke={p.deep} strokeWidth="7" strokeLinecap="round" strokeDasharray="2 9" />
        <path d="M136 306h128" stroke={p.deep} strokeWidth="4" opacity=".3" />
      </>)}
      {(p.shape === "box" || p.shape === "gift") && (<>
        <path d="M112 118 200 92l88 26v188a16 16 0 0 1-16 16H128a16 16 0 0 1-16-16Z" fill={p.main} />
        <path d="M112 118h176v26H112Z" fill={p.deep} />
        {p.shape === "gift" && (<>
          <rect x="190" y="92" width="20" height="230" fill={p.soft} />
          <path d="M200 96c-34 4-48-14-38-28 9-12 34-2 38 28Zm0 0c34 4 48-14 38-28-9-12-34-2-38 28Z" fill="none" stroke={p.soft} strokeWidth="9" />
        </>)}
      </>)}

      {/* label */}
      <g>
        <rect x={p.shape === "bottle" ? 152 : 132} y={labelY - 52} width={p.shape === "bottle" ? 96 : 136} height="104" rx="12" fill="#FFFDF8" />
        <path d="M200 0c7 0 12 5 12 12-7 0-12-5-12-12Z" fill="#15803D" transform={`translate(0 ${labelY - 44})`} />
        <text x="200" y={labelY - 18} textAnchor="middle" fontSize="10.5" fontWeight="800" letterSpacing="1.6" fill="#0B2E24">NATURAL BAZAR</text>
        {label.map((l, i) => (
          <text key={i} x="200" y={labelY + 4 + i * 17} textAnchor="middle" fontSize="14.5" fontWeight="700" fill={p.deep}>{l}</text>
        ))}
        {sizeLabel && (<>
          <rect x="168" y={labelY + 30} width="64" height="19" rx="9.5" fill={p.main} />
          <text x="200" y={labelY + 43.5} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">{sizeLabel}</text>
        </>)}
      </g>
    </svg>
  );
}

export function BrandLogo({ name, slug = "", className = "" }: { name: string; slug?: string; className?: string }) {
  const hues = ["#0B2E24", "#C2410C", "#166534", "#92400E", "#4338CA", "#B91C1C"];
  const c = hues[hash(slug || name) % hues.length];
  const initials = name.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("");
  return (
    <span className={`flex flex-col items-center justify-center gap-2 px-3 text-center ${className}`}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full text-lg font-extrabold text-white" style={{ background: c }}>{initials}</span>
      <span className="text-[13px] font-bold leading-tight text-ink">{name}</span>
    </span>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand">
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
          <path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15Z" fill="#84CC16" />
          <path d="M5 19c3-6 7-10 12-12" stroke="#0B2E24" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="18.5" cy="18.5" r="3" fill="#F97316" />
        </svg>
      </span>
      <span className={`leading-none ${light ? "text-white" : "text-brand"}`}>
        <span className="block text-[19px] font-extrabold tracking-tight">Natural<span className="text-primary">Bazar</span></span>
        <span className="bn block text-[10.5px] font-medium text-muted">খাঁটি পণ্য, প্রতিদিন</span>
      </span>
    </span>
  );
}
