import type { BouquetData, MediaItem } from "./bouquet";

export interface BouquetDraft {
  version: 1;
  baseVersion?: number;
  items: MediaItem[];
  flowerImage: string;
  bgColor: string;
  note: string;
  customTitle?: string;
  fromName: string;
  toName: string;
  isGallery: boolean;
}

/** The artwork a new bouquet starts with. */
export const DEFAULT_FLOWER_IMAGE = "flowers";

export function validDraft(value: unknown): value is BouquetDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as BouquetDraft;
  return (
    draft.version === 1 &&
    Array.isArray(draft.items) &&
    draft.items.length <= 200 &&
    draft.items.every(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.mediaId === "string" &&
        [
          "youtube",
          "spotify",
          "instagram",
          "twitter",
          "substack",
          "letterboxd",
          "link",
          "tiktok",
        ].includes(item.type) &&
        [item.x, item.y, item.rotation, item.scale].every(Number.isFinite) &&
        item.scale > 0 &&
        item.scale <= 3,
    ) &&
    ["flowers", "flowers2", "5", "1", "2", "3", "4", "6", "7"].includes(
      draft.flowerImage,
    ) &&
    /^#[0-9a-f]{6}$/i.test(draft.bgColor) &&
    typeof draft.note === "string" &&
    (draft.customTitle === undefined || typeof draft.customTitle === "string") &&
    typeof draft.fromName === "string" &&
    typeof draft.toName === "string" &&
    typeof draft.isGallery === "boolean"
  );
}

export function matchesArrangement(draft: BouquetDraft, saved: BouquetData) {
  return saved.image_url === `/${draft.flowerImage}.png` && saved.bg_color === draft.bgColor &&
    (saved.note || "") === draft.note && (saved.custom_title || "") === (draft.customTitle || "") &&
    (saved.from_name || "") === draft.fromName && (saved.to_name || "") === draft.toName &&
    saved.items.length === draft.items.length && saved.items.every((item, index) => {
      const other = draft.items[index];
      return item.id === other.id && item.mediaId === other.mediaId && item.type === other.type &&
        item.label === other.label && item.x === other.x && item.y === other.y &&
        item.rotation === other.rotation && item.scale === other.scale;
    });
}

const draftPrefix = "linkbouquet:draft:v1:";

export function localDraftId(value: string | null) {
  return value && (value === "new" || /^local-[a-f0-9-]{36}$/.test(value)) ? value : null;
}

const lastLocalDraft = "linkbouquet:last-local-draft";

const guestSenderKey = "linkbouquet:guest-sender";

export function guestSenderName() {
  try { return sessionStorage.getItem(guestSenderKey) ?? ""; }
  catch { return ""; }
}

export function rememberGuestSender(name: string) {
  try {
    if (name.trim()) sessionStorage.setItem(guestSenderKey, name.trim());
    else sessionStorage.removeItem(guestSenderKey);
  } catch { /* The current bouquet still has its sender. */ }
}

export function lastLocalDraftId() {
  try { return localDraftId(localStorage.getItem(lastLocalDraft)) || "new"; }
  catch { return "new"; }
}

export function rememberLocalDraft(id: string) {
  try { localStorage.setItem(lastLocalDraft, id); } catch { /* Draft storage is optional. */ }
}

export function draftStorageKey(id: string) {
  return draftPrefix + id;
}

// A local edit URL can survive reloads, bookmarks and an interrupted first save.
export function bouquetSaveId(id: string, viewer: number | null) {
  try { return localStorage.getItem(`linkbouquet:save:${viewer ?? "guest"}:${id}`); }
  catch { return null; }
}

export function rememberBouquetSave(id: string, viewer: number | null, save: string) {
  try { localStorage.setItem(`linkbouquet:save:${viewer ?? "guest"}:${id}`, save); }
  catch { /* The edit URL also identifies the save. */ }
}

export function forgetBouquetSave(saveId: string) {
  try {
    localStorage.removeItem(draftStorageKey(saveId));
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("linkbouquet:save:") || localStorage.getItem(key) !== saveId) continue;
      const localId = key.slice(key.lastIndexOf(":") + 1);
      localStorage.removeItem(key);
      localStorage.removeItem(draftStorageKey(localId));
      localStorage.removeItem("linkbouquet:create:" + localId);
    }
  } catch { /* Danger has already deleted the save. */ }
}

export function bouquetRequestId(id: string) {
  if (id.startsWith("local-")) return id.slice(6);
  const key = "linkbouquet:create:" + id;
  const next = crypto.randomUUID();
  try {
    const prior = localStorage.getItem(key);
    if (prior) return prior;
    localStorage.setItem(key, next);
  } catch { /* The editor retains the request ID for this session. */ }
  return next;
}

export function listLocalDrafts() {
  const drafts: { id: string; draft: BouquetDraft }[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(draftPrefix)) continue;
      const id = localDraftId(key.slice(draftPrefix.length));
      const draft = id && readDraft(key);
      if (id && draft) drafts.push({ id, draft });
    }
  } catch { /* Local storage can be disabled. */ }
  return drafts;
}

export function readDraft(key: string): BouquetDraft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw || raw.length > 1_000_000) return null;
    const draft: unknown = JSON.parse(raw);
    return validDraft(draft) ? draft : null;
  } catch {
    return null;
  }
}

export function isEmptyDraft(draft: BouquetDraft, defaultFrom = "") {
  return (
    !draft.items.length &&
    !draft.customTitle &&
    (!draft.fromName || draft.fromName === defaultFrom) &&
    !draft.toName &&
    draft.note === "Happy Valentine's Day!\nI love you like the internet!" &&
    draft.flowerImage === DEFAULT_FLOWER_IMAGE &&
    draft.bgColor === "#ffffff"
  );
}

export function writeDraft(key: string, draft: BouquetDraft, defaultFrom = ""): boolean {
  try {
    if (!validDraft(draft)) return false;
    if (draft.baseVersion === undefined && isEmptyDraft(draft, defaultFrom))
      localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}
