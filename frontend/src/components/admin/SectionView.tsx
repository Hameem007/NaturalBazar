"use client";
import { RESOURCES } from "./config";
import { Customers, Orders, Reviews, Tickets } from "./Operations";
import { ResourceCrud } from "./ResourceCrud";
import { SettingsForm } from "./SettingsForm";

/** /admin/[section] dispatcher — CRUD resources come from config.ts. */
export function SectionView({ section }: { section: string }) {
  const def = RESOURCES.find(r => r.slug === section);
  if (def) return <ResourceCrud key={def.slug} def={def} />;
  switch (section) {
    case "orders": return <Orders />;
    case "customers": return <Customers />;
    case "reviews": return <Reviews />;
    case "tickets": return <Tickets />;
    case "settings": return <SettingsForm />;
    default: return null;
  }
}
