import manifest from "@/data/images-manifest.json";
/**
 * One image manifest (src/data/images-manifest.json): every slot maps to a file
 * under public/images/. Until real photos are dropped in, components render the
 * original SVG <PackArt/> placeholder for that slot — never a hotlinked asset.
 * To go live with photos: put files at the manifest paths and set USE_PHOTOS=true.
 */
export const USE_PHOTOS = false;
export const imagesManifest = manifest;
export const imageUrl = (path?: string | null) =>
  !path ? "" : path.startsWith("http") || path.startsWith("/") ? path : `/images/${path}`;
export const productImage = (slug: string) => imageUrl(`products/${slug}.jpg`);
export const categoryImage = (slug: string) => imageUrl(`categories/${slug}.jpg`);
export const brandLogo = (slug: string) => imageUrl(`brands/${slug}.png`);
