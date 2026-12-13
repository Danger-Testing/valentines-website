const CLASSIC_PRESENT_IMAGE = "/christmas/present.webp";

export const CHRISTMAS_ARTWORK = [
  { id: "tree", src: "/christmas/tree.webp", label: "Christmas tree" },
  { id: "present", src: CLASSIC_PRESENT_IMAGE, label: "Wrapped present" },
  { id: "snow-globe", src: "/christmas/snow-globe.webp", label: "Snow globe" },
] as const;

export const GIFT_WRAP_IMAGES = [
  CLASSIC_PRESENT_IMAGE,
  "/christmas/present-evergreen.webp",
  "/christmas/present-cranberry.webp",
  "/christmas/present-snowflake.webp",
  "/christmas/present-candy-stripe.webp",
] as const;

export const DEFAULT_ARTWORK = "tree";
export const DEFAULT_BOUQUET_BACKGROUND = "#350811";

export function needsLightInk(background: string): boolean {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return false;

  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const srgb = Number.parseInt(background.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.179;
}
