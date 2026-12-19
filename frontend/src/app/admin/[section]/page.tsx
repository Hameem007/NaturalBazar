import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ADMIN_NAV, KNOWN_SECTIONS } from "@/components/admin/config";
import { SectionView } from "@/components/admin/SectionView";

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  const entry = ADMIN_NAV.find(n => n.slug === section);
  return { title: entry ? `${entry.label} · Store admin` : "Store admin", robots: { index: false, follow: false } };
}

export default async function AdminSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!KNOWN_SECTIONS.has(section)) notFound();
  return <SectionView section={section} />;
}
