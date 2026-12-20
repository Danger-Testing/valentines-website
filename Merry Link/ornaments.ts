import { glassImage, type GlassId } from "./paintedGlass";
import type { MediaItem } from "@/lib/bouquet";

const GIFT_TABLE = "Christmas table of gifts · 1840";
const MULLER = "C. Müller · Weihnachtsbaum · 1914";
const LARSSON = "Carl Larsson · Decorating the Tree · 1917";
const STETTHEIMER = "Florine Stettheimer · Christmas · 1930s";

// Keep the original slot IDs and filenames for previously saved decorations.
const ORNAMENTS = {
  bauble: { id: "bauble", label: "Red glass bauble", painting: MULLER },
  star: { id: "star", label: "Golden star", painting: STETTHEIMER },
  heart: { id: "heart", label: "Ribbon pretzel", painting: GIFT_TABLE },
  moon: { id: "moon", label: "Golden boot", painting: GIFT_TABLE },
  bird: { id: "bird", label: "Blue and ivory bird", painting: LARSSON },
  mushroom: { id: "mushroom", label: "Porcelain pitcher", painting: GIFT_TABLE },
  "night-star": { id: "night-star", label: "Shooting star", painting: MULLER },
  snowflake: { id: "snowflake", label: "Rose wreath", painting: STETTHEIMER },
  gingerbread: { id: "gingerbread", label: "Red dress doll", painting: GIFT_TABLE },
  "gingerbread-house": { id: "gingerbread-house", label: "Mantel clock", painting: MULLER },
  "celestial-heart": { id: "celestial-heart", label: "Christmas candle", painting: LARSSON },
  reindeer: { id: "reindeer", label: "Chestnut horse", painting: STETTHEIMER },
} as const;

const GIFTS = {
  classic: { id: "gift-classic", label: "Floral gift", painting: LARSSON, src: "/christmas/present.webp" },
  evergreen: { id: "gift-evergreen", label: "Evergreen gift", painting: GIFT_TABLE, src: "/christmas/present-evergreen.webp" },
  cranberry: { id: "gift-cranberry", label: "Cranberry gift", painting: GIFT_TABLE, src: "/christmas/present-cranberry.webp" },
  snowflake: { id: "gift-snowflake", label: "Pastel hatbox gift", painting: STETTHEIMER, src: "/christmas/present-snowflake.webp" },
  "candy-stripe": { id: "gift-candy-stripe", label: "Striped gift", painting: LARSSON, src: "/christmas/present-candy-stripe.webp" },
} as const;

// This order is the giftWrapIndex used in existing Appstar saves.
export const GIFT_WRAPS = Object.values(GIFTS);

export const TREE_ORNAMENTS = [
  ORNAMENTS.bauble,
  ORNAMENTS.star,
  ORNAMENTS.heart,
  ORNAMENTS.moon,
  ORNAMENTS.bird,
  ORNAMENTS.mushroom,
  ORNAMENTS["night-star"],
  ORNAMENTS.snowflake,
  ORNAMENTS.gingerbread,
  ORNAMENTS["gingerbread-house"],
  ORNAMENTS["celestial-heart"],
  ORNAMENTS.reindeer,
] as const;

export const TREE_DECORATIONS = [
  ORNAMENTS.bauble,
  GIFTS.classic,
  ORNAMENTS.star,
  ORNAMENTS.gingerbread,
  GIFTS.evergreen,
  ORNAMENTS.heart,
  ORNAMENTS.bird,
  GIFTS.cranberry,
  ORNAMENTS.snowflake,
  ORNAMENTS.mushroom,
  ORNAMENTS.moon,
  GIFTS["candy-stripe"],
  ORNAMENTS.reindeer,
  ORNAMENTS["gingerbread-house"],
  GIFTS.snowflake,
  ORNAMENTS["night-star"],
  ORNAMENTS["celestial-heart"],
] as const;

export type OrnamentId = (typeof TREE_DECORATIONS)[number]["id"] | GlassId;

const RETIRED_ORNAMENTS = new Map<string, OrnamentId>([
  ["candy-cane", "gingerbread"],
  ["present", "gingerbread-house"],
  ["bell", "reindeer"],
]);

export function getOrnament(id: string) {
  const src = glassImage(id);
  if (src) return { id: id as GlassId, label: "Painted ornament", painting: "Custom glass", src };
  const activeId = RETIRED_ORNAMENTS.get(id) ?? id;
  return TREE_DECORATIONS.find((ornament) => ornament.id === activeId);
}

export function getLinkOrnamentId(itemId: string, chosenId?: string): OrnamentId {
  const chosen = chosenId ? getOrnament(chosenId) : undefined;
  if (chosen) return chosen.id;
  // Use the saved ID so moving, removing, or unwrapping other items won't change the ornament.
  let hash = 0;
  for (let index = 0; index < itemId.length; index += 1) {
    hash = (Math.imul(hash, 31) + itemId.charCodeAt(index)) >>> 0;
  }
  return TREE_ORNAMENTS[hash % TREE_ORNAMENTS.length].id;
}

// Branch centers, in percentages of the 3:4 canvas around the tree artwork.
const BRANCH_SPOTS = [
  { x: 50, y: 43 },
  ...([
    [21, [45, 55]],
    [30, [37, 50, 63]],
    [40, [33, 44, 56, 67]],
    [50, [29, 40, 52, 63, 73]],
    [60, [27, 38, 49, 60, 71, 76]],
    [69, [23, 34, 45, 56, 67, 77]],
    [78, [23, 34, 45, 56, 67, 77]],
    [87, [22, 33, 44, 55, 66, 78]],
  ] as const).flatMap(([y, xs]) => xs.map((x) => ({ x, y }))),
];

export function nextTreeOrnamentPosition(items: readonly { x: number; y: number; scale: number }[]) {
  let best = BRANCH_SPOTS[0];
  let bestClearance = -Infinity;
  for (const spot of BRANCH_SPOTS) {
    let clearance = Infinity;
    for (const item of items) {
      const distance = Math.hypot((spot.x - item.x) * 0.75, spot.y - item.y);
      clearance = Math.min(clearance, distance - item.scale * 5);
    }
    if (clearance > bestClearance) {
      best = spot;
      bestClearance = clearance;
    }
  }
  return best;
}

export function ornamentSource(id: OrnamentId) {
  const decoration = getOrnament(id);
  return decoration && "src" in decoration ? decoration.src : `/christmas/ornaments/${id}.webp`;
}

export function isGift(item: MediaItem, presentsOnly: boolean) {
  return presentsOnly || GIFT_WRAPS.some(gift => gift.id === item.ornamentId);
}

export function giftStyle(item: MediaItem) {
  // Older trees saved gift-shaped decorations with an unrelated default
  // wrap index. Prefer the actual decoration the sender picked.
  return GIFT_WRAPS.find(option => option.id === item.ornamentId) ??
    GIFT_WRAPS[item.giftWrapIndex ?? 0] ?? GIFT_WRAPS[0];
}

export function decorationSource(item: MediaItem, presentsOnly: boolean) {
  if (presentsOnly) return giftStyle(item).src;
  return ornamentSource(getLinkOrnamentId(item.id, item.ornamentId));
}

export function revealSound(item: MediaItem, presentsOnly: boolean) {
  if (isGift(item, presentsOnly)) return "/christmas/unwrap.mp3";
  // The artwork and sound share a catalog ID, including for retired designs.
  const id = getLinkOrnamentId(item.id, item.ornamentId);
  return `/christmas/sounds/${id.startsWith("glass1:") ? "bauble" : id}.mp3`;
}

export function nextGiftPosition(items: MediaItem[]) {
  const positions = [
    [50, 50], [29, 35], [71, 35], [29, 65], [71, 65],
    [50, 23], [50, 77], [18, 50], [82, 50], [18, 21],
    [82, 21], [18, 79], [82, 79],
  ];
  const point = positions.find(([x, y]) =>
    items.every((item) => Math.hypot(item.x - x, item.y - y) >= 16),
  ) ?? [30 + Math.random() * 40, 30 + Math.random() * 40];
  return { x: point[0], y: point[1] };
}
