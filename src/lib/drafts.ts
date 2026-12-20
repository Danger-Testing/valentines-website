import { theme } from "@/lib/theme";
import type { BouquetData, MediaItem } from "./bouquet";

export interface BouquetDraft {
  version: 1;
  baseVersion?: number;
  items: MediaItem[];
  flowerImage: string;
  showLinks?: boolean;
  bgColor: string;
  note: string;
  customTitle?: string;
  fromName: string;
  toName: string;
  isGallery: boolean;
}

/** The artwork a new bouquet starts with. */
export const DEFAULT_FLOWER_IMAGE = theme.artwork[0].id;

export const FLOWER_OPTIONS = theme.artwork.map(option => option.id);

export function isRaster(value: string) {
  return /^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+=*$/.test(value);
}

export function flowerSelection(url: string | null) {
  if (url && isRaster(url)) return url;
  return theme.artwork.find(option => url === option.src)?.id ?? DEFAULT_FLOWER_IMAGE;
}

export function flowerUrl(selection: string) {
  return isRaster(selection) ? selection : theme.artwork.find(option => option.id === selection)?.src ?? theme.artwork[0].src;
}

export function validDecoration(item: { ornamentId?: unknown; giftWrapIndex?: unknown }) {
  return (item.ornamentId === undefined || typeof item.ornamentId === "string") &&
    (item.giftWrapIndex === undefined || (typeof item.giftWrapIndex === "number" &&
      Number.isSafeInteger(item.giftWrapIndex) && item.giftWrapIndex >= 0));
}

export function validDraft(value: unknown): value is BouquetDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as BouquetDraft;
  return (
    draft.version === 1 &&
    (draft.showLinks === undefined || typeof draft.showLinks === "boolean") &&
    Array.isArray(draft.items) &&
    draft.items.length <= 200 &&
    draft.items.every(
      (item) =>
        item &&
        typeof item.id === "string" &&
        typeof item.mediaId === "string" &&
        validDecoration(item) &&
        [
          "youtube",
          "spotify",
          "instagram",
          "twitter",
          "substack",
          "letterboxd",
          "link",
          "tiktok",
          "ornament",
        ].includes(item.type) &&
        [item.x, item.y, item.rotation, item.scale].every(Number.isFinite) &&
        item.scale > 0 &&
        item.scale <= 3,
    ) &&
    typeof draft.flowerImage === "string" &&
    (FLOWER_OPTIONS.includes(draft.flowerImage) || isRaster(draft.flowerImage)) &&
    /^#[0-9a-f]{6}$/i.test(draft.bgColor) &&
    typeof draft.note === "string" &&
    (draft.customTitle === undefined || typeof draft.customTitle === "string") &&
    typeof draft.fromName === "string" &&
    typeof draft.toName === "string" &&
    typeof draft.isGallery === "boolean"
  );
}

export function matchesArrangement(draft: BouquetDraft, saved: BouquetData) {
  return saved.image_url === flowerUrl(draft.flowerImage) && saved.bg_color === draft.bgColor &&
    Boolean(saved.show_links) === Boolean(draft.showLinks) &&
    (saved.note || "") === draft.note && (saved.custom_title || "") === (draft.customTitle || "") &&
    (saved.from_name || "") === draft.fromName && (saved.to_name || "") === draft.toName &&
    saved.items.length === draft.items.length && saved.items.every((item, index) => {
      const other = draft.items[index];
      return item.id === other.id && item.mediaId === other.mediaId && item.type === other.type &&
        item.ornamentId === other.ornamentId && item.giftWrapIndex === other.giftWrapIndex &&
        item.label === other.label && item.x === other.x && item.y === other.y &&
        item.rotation === other.rotation && item.scale === other.scale;
    });
}

const draftPrefix = `${theme.storage}:draft:v1:`;

export function localDraftId(value: string | null) {
  return value && (value === "new" || /^local-[a-f0-9-]{36}$/.test(value)) ? value : null;
}

const lastLocalDraft = `${theme.storage}:last-local-draft`;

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
  try { return localStorage.getItem(`${theme.storage}:save:${viewer ?? "guest"}:${id}`); }
  catch { return null; }
}

export function rememberBouquetSave(id: string, viewer: number | null, save: string) {
  try { localStorage.setItem(`${theme.storage}:save:${viewer ?? "guest"}:${id}`, save); }
  catch { /* The edit URL also identifies the save. */ }
}

export function forgetBouquetSave(saveId: string) {
  try {
    localStorage.removeItem(draftStorageKey(saveId));
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(`${theme.storage}:save:`) || localStorage.getItem(key) !== saveId) continue;
      const localId = key.slice(key.lastIndexOf(":") + 1);
      localStorage.removeItem(key);
      localStorage.removeItem(draftStorageKey(localId));
      localStorage.removeItem(`${theme.storage}:create:` + localId);
    }
  } catch { /* Appstar has already deleted the save. */ }
}

export function bouquetRequestId(id: string) {
  if (id.startsWith("local-")) return id.slice(6);
  const key = `${theme.storage}:create:` + id;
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

export const DEFAULT_BOUQUET_NOTE = theme.note;

export function editableBouquetNote(note: string) {
  return note === "Happy Valentine's Day!\nI love you like the internet!" ? DEFAULT_BOUQUET_NOTE : note;
}

export function isEmptyDraft(draft: BouquetDraft, defaultFrom = "") {
  return (
    !draft.items.length &&
    !draft.showLinks &&
    !draft.customTitle &&
    (!draft.fromName || draft.fromName === defaultFrom) &&
    !draft.toName &&
    editableBouquetNote(draft.note) === DEFAULT_BOUQUET_NOTE &&
    draft.flowerImage === DEFAULT_FLOWER_IMAGE &&
    draft.bgColor === theme.background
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
