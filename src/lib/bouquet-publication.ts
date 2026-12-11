import type { PendingPublication } from "./danger-bouquet";

const legacyKey = "linkbouquet:app-saves:publication:v1";
const receiptKey = (id: string) => `linkbouquet:publish:${id}`;

export function legacyPublication(): PendingPublication | null {
  try { return JSON.parse(localStorage.getItem(legacyKey) || "null"); }
  catch { return null; }
}

export function forgetPublication(id: string) {
  localStorage.removeItem(receiptKey(id));
  if (legacyPublication()?.slug === id) localStorage.removeItem(legacyKey);
}
