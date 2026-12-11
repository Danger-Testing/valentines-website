import { afterEach, describe, expect, test } from "bun:test";
import { flowerSelection, flowerUrl, matchesArrangement, readDraft, writeDraft, type BouquetDraft } from "../src/lib/drafts";
const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
afterEach(() => {
  if (original) Object.defineProperty(globalThis, "localStorage", original);
  else Reflect.deleteProperty(globalThis, "localStorage");
});
const draft: BouquetDraft = {
  version: 1,
  items: [
    {
      id: "one",
      type: "link",
      mediaId: "https://example.com",
      x: 50,
      y: 50,
      scale: 0.8,
      rotation: 0,
    },
  ],
  flowerImage: "flowers",
  bgColor: "#ffffff",
  fromName: "Test",
  toName: "",
  note: "A note",
  isGallery: false,
};
function storage() {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  });
  return values;
}
describe("draft recovery", () => {
  test("persists links, layout, note and gallery preference across reads", () => {
    storage();
    expect(writeDraft("new", draft)).toBe(true);
    expect(readDraft("new")).toEqual(draft);
    expect(readDraft("different-bouquet")).toBe(null);
  });
  test("keeps a pending edit that clears the last link from a saved bouquet", () => {
    storage();
    const cleared = { ...draft, baseVersion: 4, items: [], fromName: "",
      note: "Happy Valentine's Day!\nI love you like the internet!" };
    expect(writeDraft("saved", cleared)).toBe(true);
    expect(readDraft("saved")).toEqual(cleared);
    expect(writeDraft("new", { ...cleared, baseVersion: undefined })).toBe(true);
    expect(readDraft("new")).toBeNull();
  });
  test("ignores corrupt and unknown-version drafts", () => {
    const values = storage();
    for (const bad of [
      "{",
      '{"version":99}',
      JSON.stringify({ ...draft, items: [null] }),
      JSON.stringify({ ...draft, items: [{ ...draft.items[0], scale: -1 }] }),
    ]) {
      values.set("new", bad);
      expect(readDraft("new")).toBe(null);
    }
  });
  test("unavailable storage does not crash editing or claim successful persistence", () => {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("Storage blocked");
      },
    });
    expect(readDraft("new")).toBe(null);
    expect(writeDraft("new", draft)).toBe(false);
  });
});

test("opening and recovering a custom bouquet preserves its image until a flower is selected", () => {
  storage();
  const url = "data:image/png;base64,AAAA";
  const loaded = { ...draft, flowerImage: flowerSelection(url) };
  const saved = { items: draft.items, paths: [], image_url: url, bg_color: draft.bgColor, note: draft.note, from_name: draft.fromName };
  expect(matchesArrangement(loaded, saved)).toBe(true);
  expect(writeDraft("custom", { ...loaded, note: "edited" })).toBe(true);
  expect(flowerUrl(readDraft("custom")!.flowerImage)).toBe(url);
  expect(matchesArrangement({ ...loaded, flowerImage: "flowers" }, saved)).toBe(false);
  expect(flowerUrl("flowers")).toBe("/flowers.png");
});
