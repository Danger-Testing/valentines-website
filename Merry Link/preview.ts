import { artworkSize, type ArtworkInput } from "@/lib/bouquet-artwork";
import { CHRISTMAS_ARTWORK, DEFAULT_BOUQUET_BACKGROUND } from "./artwork";
import { decorationSource, isGift } from "./ornaments";

// Match the editor's centered 3:4 stage and draw only bundled decorations.
// Link targets never become image sources or appear on wrapped gifts.
export async function renderChristmasPreview(input: ArtworkInput): Promise<Blob> {
  const art = CHRISTMAS_ARTWORK.find(candidate => candidate.src === input.image_url) ?? CHRISTMAS_ARTWORK[0];
  const gifts = art.id === "present";
  const items = input.items ?? [];
  const images = new Map<string, HTMLImageElement>();
  const sources = items.map(item => decorationSource(item, isGift(item, gifts)));
  if (!gifts) sources.push(art.src);
  await Promise.all([...new Set(sources)].map(async src => {
    const image = new Image();
    image.src = src;
    await image.decode();
    images.set(src, image);
  }));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = artworkSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Preview rendering is unavailable.");
  ctx.fillStyle = input.bg_color || DEFAULT_BOUQUET_BACKGROUND;
  ctx.fillRect(0, 0, artworkSize, artworkSize);
  const width = artworkSize * 0.75;
  ctx.translate((artworkSize - width) / 2, 0);
  const draw = (src: string, x: number, y: number, w: number, h: number, angle = 0) => {
    const image = images.get(src)!;
    const ratio = Math.min(w / image.naturalWidth, h / image.naturalHeight);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * Math.PI / 180);
    ctx.scale(ratio, ratio);
    ctx.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
    ctx.restore();
  };
  if (!gifts) draw(art.src, width / 2, artworkSize / 2, width, artworkSize);
  else if (items.length === 1) {
    // A lone gift should be recognizable even on a small chat card.
    draw(sources[0], width / 2, artworkSize / 2, width * 0.85, width * 0.85, items[0].rotation);
  }
  if (!gifts || items.length > 1) items.forEach((item, i) => {
    const size = (isGift(item, gifts) ? 120 : 112) * item.scale * width / 900;
    draw(sources[i], width * item.x / 100, artworkSize * item.y / 100, size, size, item.rotation);
  });
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error("Could not encode the preview."));
  }, "image/jpeg", 0.9));
}
