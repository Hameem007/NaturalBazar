import type { Metadata } from "next";
import { Hind_Siliguri, Inter } from "next/font/google";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { FloatingElements, Footer, Header, MobileBottomBar, Nav } from "@/components/shell";
import { StoreProvider } from "@/context/StoreContext";
import "./globals.css";

/* Inter + Hind Siliguri via next/font/google (verified reachable at build time;
   if a future sandbox cannot fetch Google Fonts, swap these for the CSS stack
   in globals.css — --font-sans already falls back to Noto Sans Bengali/system). */
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Natural Bazar — Honest pantry staples, delivered", template: "%s | Natural Bazar" },
  description: "Honey, cold-pressed oils, gurr, dates, spices and everyday staples from Bangladeshi farms, delivered to your door.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${hind.variable}`}>
      <body>
        <StoreProvider>
          <Header />
          <Nav />
          <main>{children}</main>
          <Footer />
          <FloatingElements />
          <MobileBottomBar />
          <CartDrawer />
        </StoreProvider>
      </body>
    </html>
  );
}
