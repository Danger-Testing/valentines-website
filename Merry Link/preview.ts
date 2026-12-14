import { artworkSize, type ArtworkInput } from "@/lib/bouquet-artwork";
import { CHRISTMAS_ARTWORK, DEFAULT_BOUQUET_BACKGROUND } from "./artwork";
import { decorationSource, isGift } from "./ornaments";
import { getLinkLabel, getMediaUrl } from "./links";

// Use local artwork and text so external thumbnails can't taint the share canvas.
export async function renderChristmasPreview(input: ArtworkInput): Promise<Blob> {
  const art = CHRISTMAS_ARTWORK.find(candidate => candidate.src === input.image_url) ?? CHRISTMAS_ARTWORK[0];
  const gifts = art.id === "present";
  const items = input.items ?? [];
  const images = new Map<string, HTMLImageElement>();
  const sources = input.show_links ? [] : items.map(item => decorationSource(item, gifts));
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
  if (input.show_links) {
    for (const item of items) {
      const url = getMediaUrl(item);
      const title = url ? getLinkLabel(item, url) : "Link unavailable";
      ctx.save();
      ctx.translate(width * item.x / 100, artworkSize * item.y / 100);
      ctx.rotate(item.rotation * Math.PI / 180);
      const scale = item.scale * width / 900;
      ctx.scale(scale, scale);
      ctx.fillStyle = "#fffaf1";
      ctx.beginPath();
      ctx.roundRect(-84, -74, 168, 148, 15);
      ctx.fill();
      ctx.fillStyle = "#164a36";
      ctx.beginPath();
      ctx.roundRect(-76, -66, 152, 96, 10);
      ctx.fill();
      ctx.textAlign = "center";
      ctx.fillStyle = "#fffaf1";
      ctx.font = "bold 38px sans-serif";
      ctx.fillText(url ? title.charAt(0).toUpperCase() : "?", 0, -5);
      ctx.fillStyle = "#350811";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(title.length > 14 ? title.slice(0, 13) + "…" : title, 0, 58, 148);
      ctx.restore();
    }
  } else if (gifts && items.length === 1) {
    // A lone gift should be recognizable even on a small chat card.
    draw(sources[0], width / 2, artworkSize / 2, width * 0.85, width * 0.85, items[0].rotation);
  } else items.forEach((item, i) => {
    const size = (isGift(item, gifts) ? 120 : 112) * item.scale * width / 900;
    draw(sources[i], width * item.x / 100, artworkSize * item.y / 100, size, size, item.rotation);
  });
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error("Could not encode the preview."));
  }, "image/jpeg", 0.9));
}
