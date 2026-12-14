import { theme } from "@/lib/theme";
import { flowerSelection, flowerUrl, validDecoration } from "./drafts";
import type { AppSaveHandle, AppSaveSnapshot } from "@dangertesting/sdk";
import { getBouquetTitle } from "./bouquet-title";
import { renderBouquetPreview } from "./render-bouquet-preview";
import type { BouquetData, MediaItem, Point } from "./bouquet";
import type { Player } from "./use-danger-player";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validMedia(value: unknown): value is MediaItem {
  if (!record(value) || !validDecoration(value) || typeof value.id !== "string" || typeof value.mediaId !== "string" ||
      ![value.x, value.y, value.scale, value.rotation].every(Number.isFinite) ||
      (value.label !== undefined && typeof value.label !== "string")) return false;
  switch (value.type) {
    case "link":
    case "substack":
    case "letterboxd":
      return /^https?:\/\//i.test(value.mediaId);
    case "ornament":
    case "tiktok":
    case "youtube":
    case "twitter":
    case "instagram":
    case "spotify":
      return true;
    default:
      return false;
  }
}

function validPath(value: unknown): value is Point[] {
  return Array.isArray(value) && value.every((point) =>
    record(point) && Number.isFinite(point.x) && Number.isFinite(point.y));
}

export function readArrangement(snapshot: Pick<AppSaveSnapshot, "kind" | "data"> & { title?: string }): BouquetData {
  const data: unknown = snapshot.data;
  if (snapshot.kind !== "bouquet" || !record(data) || !Array.isArray(data.items) ||
      !data.items.every(validMedia)) throw new Error("This save is not a Link Bouquet.");
  const from = typeof data.from_name === "string" ? data.from_name : null;
  const to = typeof data.to_name === "string" ? data.to_name : null;
  // Older saves can have a title in the SDK envelope only.
  const legacyTitle = snapshot.title !== getBouquetTitle(from || "", to || "") ? snapshot.title : null;
  return {
    custom_title: typeof data.custom_title === "string" ? data.custom_title : legacyTitle ?? null,
    ...(typeof data.legacyLikes === "number" && Number.isSafeInteger(data.legacyLikes) && data.legacyLikes > 0 ? { legacyLikes: data.legacyLikes } : {}),
    items: data.items,
    ...(data.show_links === true ? { show_links: true } : {}),
    paths: Array.isArray(data.paths) && data.paths.every(validPath)
      ? data.paths.map((path) => path.map(({ x, y }) => ({ x, y }))) : [],
    image_url: flowerUrl(flowerSelection(typeof data.image_url === "string" ? data.image_url : null)),
    bg_color: typeof data.bg_color === "string" && /^#[\da-f]{6}$/i.test(data.bg_color)
      ? data.bg_color : theme.background,
    from_name: from,
    to_name: to,
    note: typeof data.note === "string" ? data.note : null,
  };
}

export async function openBouquet(player: Player, slug: string, current: boolean) {
  const save = current
    ? await player.saves.openCurrent()
    : await player.saves.open(slug);
  if (!save) throw new Error("This bouquet could not be opened.");
  const snapshot = await save.read();
  return { save, snapshot, data: readArrangement(snapshot) };
}

export function arrangementPayload(bouquet: BouquetData) {
  const title = getBouquetTitle(bouquet.from_name || "", bouquet.to_name || "", bouquet.custom_title);
  const data = {
    ...(bouquet.show_links ? { show_links: true } : {}),
    ...(bouquet.legacyLikes ? { legacyLikes: bouquet.legacyLikes } : {}),
    custom_title: bouquet.custom_title?.trim() || null,
    image_url: bouquet.image_url, bg_color: bouquet.bg_color ?? null,
    items: bouquet.items.map((item) => ({ ...item })),
    paths: bouquet.paths.map((path) => path.map((point) => ({ ...point }))),
    from_name: bouquet.from_name ?? null, to_name: bouquet.to_name ?? null, note: bouquet.note ?? null,
  };
  return { title, data };
}

export async function setArtwork(save: AppSaveHandle, bouquet: BouquetData) {
  const title = getBouquetTitle(bouquet.from_name || "", bouquet.to_name || "", bouquet.custom_title);
  await save.setPreview({ image: await renderBouquetPreview(bouquet), alt: title });
}
