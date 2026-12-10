import path from "node:path";
import sharp from "sharp";
import { artworkSize, describeArtwork, type ArtworkInput } from "../src/lib/bouquet-artwork";

export { artworkSize };

export async function renderBouquetArtwork(bouquet: ArtworkInput) {
  const { filename, background, width, overlay } = describeArtwork(bouquet);
  const flower = await sharp(path.join(process.cwd(), "public", filename))
    .resize(width, artworkSize, {
      fit: "contain",
      background,
    })
    .flatten({ background })
    .png()
    .toBuffer();
  return sharp({
    create: {
      width: artworkSize,
      height: artworkSize,
      channels: 3,
      background,
    },
  })
    .composite([{ input: flower, gravity: "centre" }, { input: Buffer.from(overlay) }])
    .jpeg({ quality: 88 })
    .toBuffer();
}
