import { theme } from "@/lib/theme";
import { isRaster } from "./drafts";
import { artworkSize, describeArtwork, type ArtworkInput } from "./bouquet-artwork";

async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function renderBouquetPreview(bouquet: ArtworkInput): Promise<Blob> {
  if (theme.preview) return theme.preview(bouquet);
  const { filename, width, background, overlay } = describeArtwork(bouquet);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = artworkSize;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Bouquet preview rendering is unavailable.");

  const flower = await loadImage(bouquet.image_url && isRaster(bouquet.image_url) ? bouquet.image_url : "/" + filename);
  const scale = Math.min(width / flower.naturalWidth, artworkSize / flower.naturalHeight);
  const w = flower.naturalWidth * scale;
  const h = flower.naturalHeight * scale;
  context.fillStyle = background;
  context.fillRect(0, 0, artworkSize, artworkSize);
  context.drawImage(flower, (artworkSize - w) / 2, (artworkSize - h) / 2, w, h);
  const markers = URL.createObjectURL(new Blob([overlay], { type: "image/svg+xml" }));
  try {
    context.drawImage(await loadImage(markers), 0, 0);
  } finally {
    URL.revokeObjectURL(markers);
  }
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not encode the bouquet preview."));
    }, "image/jpeg", 0.88);
  });
}
