export function getBouquetTitle(fromName: string, toName: string, customTitle?: string | null) {
  if (customTitle?.trim()) return customTitle.trim().slice(0, 200);
  const from = fromName.trim();
  const to = toName.trim();

  if (from && to) return `${from} + ${to}'s Link Bouquet`.slice(0, 200);
  if (from) return `${from}'s Link Bouquet`.slice(0, 200);
  if (to) return `Link Bouquet for ${to}`.slice(0, 200);
  return "Link Bouquet";
}
