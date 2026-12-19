import type { MetadataRoute } from "next";
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

/** Crawl the shop, never the panel, the account, or a checkout.
 *  (Admin pages also carry noindex metadata of their own.) */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/", "/account", "/account/", "/checkout", "/order-confirmation/",
        "/login", "/register", "/style-guide", "/api/"],
    }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
