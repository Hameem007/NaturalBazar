/** "Save 4%" / "Save 10.3%" — one decimal only when it earns it (§5.5, §5.7).
 * Pure module so server pages and client components can both use it. */
export const saveText = (price: number, compare?: number | null) => {
  if (!compare || compare <= price) return "";
  const p = ((compare - price) / compare) * 100;
  const r = Math.round(p * 10) / 10;
  return `Save ${Number.isInteger(r) ? r : r.toFixed(1)}%`;
};
