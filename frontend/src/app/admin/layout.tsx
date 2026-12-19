import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";

/* Admin lives inside the root storefront shell (header/nav/footer stay, which
   keeps "view store" one click away); the panel itself is a clean banded
   workspace with its own sidebar. Never indexed. */
export const metadata: Metadata = {
  title: "Store admin",
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
