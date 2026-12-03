import { expect, test } from "bun:test";
import sharp from "sharp";
import { renderBouquetArtwork } from "../src/lib/server/bouquet-artwork";
import { getBouquetTitle } from "../src/lib/bouquet-title";

test("the public image follows the saved flower, background and link coordinates", async () => {
  const item = {
    id: "one",
    type: "youtube" as const,
    mediaId: "example",
    x: 50,
    y: 50,
    rotation: 0,
    scale: 1,
  };
  const bouquet = {
    image_url: "/flowers2.png",
    bg_color: "#556677",
    items: [item],
  };
  const original = await renderBouquetArtwork(bouquet);
  const moved = await renderBouquetArtwork({
    ...bouquet,
    items: [{ ...item, x: 18 }],
  });
  const alternate = await renderBouquetArtwork({
    ...bouquet,
    image_url: "/flowers.png",
  });
  expect(await sharp(original).metadata()).toMatchObject({
    format: "jpeg",
    width: 800,
    height: 800,
  });
  expect(original.equals(moved)).toBe(false);
  expect(original.equals(alternate)).toBe(false);
  expect(getBouquetTitle("Nan", "Samuel")).toBe("Nan + Samuel's Link Bouquet");
});
