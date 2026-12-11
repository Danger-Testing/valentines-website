import { expect, test } from "bun:test";
import { describeArtwork } from "../src/lib/bouquet-artwork";
import { renderBouquetPreview } from "../src/lib/render-bouquet-preview";
import { getBouquetTitle } from "../src/lib/bouquet-title";

test("the public image follows the saved flower, background and link coordinates", () => {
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
  const original = describeArtwork(bouquet);
  const moved = describeArtwork({
    ...bouquet,
    items: [{ ...item, x: 18 }],
  });
  const alternate = describeArtwork({
    ...bouquet,
    image_url: "/flowers.png",
  });
  expect(original).toMatchObject({ filename: "flowers2.png", background: "#556677" });
  expect(original.overlay).toContain("translate(400 400)");
  expect(moved.overlay).toContain("translate(208 400)");
  expect(alternate.filename).toBe("flowers.png");
  expect(getBouquetTitle("Nan", "Samuel")).toBe("Nan + Samuel's Link Bouquet");
});

test("the browser renderer encodes a square JPEG and keeps imported artwork", async () => {
  const sources: string[] = [];
  class TestImage {
    src = "";
    naturalWidth = 600;
    naturalHeight = 800;
    async decode() { sources.push(this.src); }
  }
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toBlob(done: BlobCallback, type: string) { done(new Blob([], { type })); },
  };
  const globals = { Image: TestImage, document: { createElement: () => canvas } };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  try {
    Object.assign(globalThis, globals);
    const image = "data:image/png;base64,AAAA";
    const preview = await renderBouquetPreview({ image_url: image, items: [] });
    expect(preview.type).toBe("image/jpeg");
    expect(canvas).toMatchObject({ width: 800, height: 800 });
    expect(sources[0]).toBe(image);
    expect(sources[1]).toStartWith("blob:");
  } finally {
    for (const key of Object.keys(globals)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
