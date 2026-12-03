import path from "node:path";
import sharp from "sharp";
import type { MediaItem, MediaType } from "../supabase";

export const artworkSize = 800;
const markerStyles: Record<MediaType, [string, string]> = {
  youtube: ["#ff0000", '<path fill="white" d="M-5-8 9 0-5 8z"/>'],
  instagram: [
    "url(#instagram)",
    '<rect x="-7" y="-7" width="14" height="14" rx="4" fill="none" stroke="white" stroke-width="2"/><circle r="3" fill="none" stroke="white" stroke-width="2"/><circle cx="4" cy="-4" r="1" fill="white"/>',
  ],
  spotify: ["#1db954", '<circle r="5" fill="white"/>'],
  letterboxd: [
    "#14181c",
    '<circle cx="-7" r="5" fill="#ff8000"/><circle r="5" fill="#00e054"/><circle cx="7" r="5" fill="#40bcf4"/>',
  ],
  link: [
    "#ffffff",
    '<path d="M-6 6 6-6M-5-6H6V5" fill="none" stroke="#333" stroke-width="2.5"/>',
  ],
  twitter: [
    "#111111",
    '<path d="m-6-7 12 14m-12 0L6-7" stroke="white" stroke-width="2"/>',
  ],
  tiktok: [
    "#111111",
    '<path d="M1 4v-12q2 5 7 5" fill="none" stroke="white" stroke-width="3"/><circle cx="-2" cy="5" r="4" fill="white"/>',
  ],
  substack: [
    "#ff6719",
    '<path d="M-7-7H7M-7-3H7" stroke="white" stroke-width="2"/><path d="M-7 0H7v9L0 5l-7 4z" fill="white"/>',
  ],
};

function marker(item: MediaItem) {
  if (!item || !Number.isFinite(item.x) || !Number.isFinite(item.y)) return "";
  const style = Object.hasOwn(markerStyles, item.type)
    ? markerStyles[item.type]
    : markerStyles.link;
  // The editor positions links in percentages of its 3:4 canvas.
  const x = 100 + 6 * item.x;
  const y = 8 * item.y;
  const scale = Number.isFinite(item.scale)
    ? Math.min(4, Math.max(0.1, item.scale))
    : 1;
  const rotation = Number.isFinite(item.rotation) ? item.rotation % 360 : 0;
  return `<g transform="translate(${x} ${y}) rotate(${rotation}) scale(${scale})"><rect x="-32" y="-20" width="64" height="40" rx="8" fill="${style[0]}" stroke="#000" stroke-opacity=".14"/>${style[1]}</g>`;
}

export async function renderBouquetArtwork(bouquet: {
  image_url: string | null;
  bg_color: string | null;
  items: MediaItem[] | null;
}) {
  const match = /^(?:\/)?(flowers2?|[1-7])\.png$/.exec(bouquet.image_url || "");
  const filename = (match?.[1] || "flowers") + ".png";
  const background =
    filename === "5.png"
      ? "#000000"
      : /^#[\da-f]{6}$/i.test(bouquet.bg_color || "")
        ? bouquet.bg_color!
        : "#ffffff";
  const flower = await sharp(path.join(process.cwd(), "public", filename))
    .resize(filename === "5.png" ? artworkSize : 600, artworkSize, {
      fit: "contain",
      background,
    })
    .flatten({ background })
    .png()
    .toBuffer();
  const markers = (Array.isArray(bouquet.items) ? bouquet.items : [])
    .slice(0, 512)
    .map(marker)
    .join("");
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800"><defs><linearGradient id="instagram" x2="1" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#8646df"/><stop offset=".5" stop-color="#e44067"/><stop offset="1" stop-color="#ffb534"/></linearGradient></defs>${markers}</svg>`,
  );
  return sharp({
    create: {
      width: artworkSize,
      height: artworkSize,
      channels: 3,
      background,
    },
  })
    .composite([{ input: flower, gravity: "centre" }, { input: overlay }])
    .jpeg({ quality: 88 })
    .toBuffer();
}
