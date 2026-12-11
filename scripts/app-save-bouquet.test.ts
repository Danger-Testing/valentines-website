import { expect, test } from "bun:test";
import { readArrangement } from "../src/lib/app-save-bouquet";
import { describeArtwork } from "../src/lib/bouquet-artwork";
import { readFile } from "node:fs/promises";

test("the public fixture round-trips the bouquet arrangement without publication or owner metadata", () => {
  const row = {
    "slug": "fixture-bouquet-public",
    "is_gallery": true,
    "from_name": "Ari",
    "to_name": "Nina",
    "image_url": "/flowers2.png",
    "bg_color": "#ead5db",
    "items": [
      {
        "id": "song",
        "type": "spotify",
        "mediaId": "track/fixture",
        "label": "Our song",
        "x": 40,
        "y": 53,
        "rotation": 8,
        "scale": 0.9
      }
    ],
    "note": "The record shop on Saturday.",
    "paths": []
  };
  const data = readArrangement({ kind: "bouquet", data: row });
  expect(data.image_url).toBe("/flowers2.png");
  expect(data.items[0].x).toBe(40);
  expect(data.note).toBe("The record shop on Saturday.");
  expect(data).not.toHaveProperty("is_gallery");
  const art = describeArtwork(data);
  expect(art.filename).toBe("flowers2.png");
  expect(art.overlay).toContain("translate(340 424)");
});

test("incompatible saves and unsafe link targets never render as bouquet embeds", () => {
  expect(() => readArrangement({ kind: "map", data: { items: [] } })).toThrow();
  expect(() => readArrangement({ kind: "bouquet", data: {
    items: [{ id: "x", type: "substack", mediaId: "javascript:void(0)", x: 0, y: 0, rotation: 0, scale: 1 }],
  } })).toThrow();
});

test("the app-level action is available to viewers once per participant", async () => {
  const manifest = JSON.parse(await readFile(new URL("../app-saves.json", import.meta.url), "utf8"));
  expect(manifest.kinds.bouquet.actions["send-thanks"]).toMatchObject({
    role: "viewer", once: "participant", notify: { recipients: ["owner"], view: "bouquet" },
  });
});

test("uses a saved title override and preserves envelope-only titles from earlier bouquets", () => {
  const snapshot = { kind: "bouquet", title: "Night garden", data: { items: [], from_name: "Mira", to_name: "Jo" } };
  expect(readArrangement(snapshot).custom_title).toBe("Night garden");
  expect(readArrangement({ ...snapshot, title: "Mira + Jo's Link Bouquet" }).custom_title).toBeNull();
  expect(readArrangement({ ...snapshot, data: { ...snapshot.data, custom_title: "New title" } }).custom_title).toBe("New title");
});

test("historical likes and custom raster artwork survive loading", () => {
  const imported = { items: [], legacyLikes: 2, image_url: "data:image/png;base64,AAAA" };
  expect(readArrangement({kind: "bouquet", data: imported})).toMatchObject(imported);
  expect(readArrangement({kind: "bouquet", data: {items: [], image_url: "data:image/svg+xml;base64,AAAA"}}).image_url).toBe("/flowers.png");
});
