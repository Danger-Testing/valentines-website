export function getBouquetTitle(fromName: string, toName: string) {
  const from = fromName.trim();
  const to = toName.trim();

  if (from && to) return `${from} + ${to}'s Link Bouquet`;
  if (from) return `${from}'s Link Bouquet`;
  if (to) return `Link Bouquet for ${to}`;
  return "Link Bouquet";
}
