const CLASSIC_PRESENT_IMAGE = "/christmas/present.webp";

export const TREE_ARTWORK = [
  {
    id: "tree-candlelight", src: "/christmas/trees/candlelight.webp", label: "Candlelight", year: "1891",
    source: { title: "Viggo Johansen, Glade jul", url: "https://www.hirschsprung.dk/en/collection/art/the-skagen-painters" },
  },
  {
    id: "tree-vermilion", src: "/christmas/trees/vermilion.webp", label: "Vermilion", year: "1911",
    source: { title: "Marianne von Werefkin, Weihnachtsbaum", url: "https://www.kettererkunst.de/kunst/kd/details.php?obnr=115001736&anummer=428&detail=1" },
  },
  {
    id: "tree-silver", src: "/christmas/trees/silver.webp", label: "Silver lights", year: "1923",
    source: { title: "National Photo Company, Community Christmas Tree", url: "https://www.loc.gov/pictures/item/2016848489/" },
  },
  {
    id: "tree-pastel", src: "/christmas/trees/pastel.webp", label: "Pastel", year: "1930s",
    source: { title: "Florine Stettheimer, Christmas", url: "https://artgallery.yale.edu/collections/objects/43405" },
  },
  {
    id: "tree-ribbon", src: "/christmas/trees/ribbon.webp", label: "Blue ribbon", year: "1961",
    source: { title: "Robert Knudsen, White House Christmas Tree", url: "https://www.jfklibrary.org/asset-viewer/archives/jfkwhp-1961-12-13-d#?image_identifier=JFKWHP-KN-C19677" },
  },
] as const;

export const CHRISTMAS_ARTWORK = [
  ...TREE_ARTWORK,
  // Older drafts and shared trees still use these images.
  { id: "tree", src: "/christmas/tree.webp", label: "Classic" },
  { id: "present", src: CLASSIC_PRESENT_IMAGE, label: "Wrapped present" },
  { id: "snow-globe", src: "/christmas/snow-globe.webp", label: "Snow globe" },
] as const;

export function isTreeArtwork(id: string) {
  return id === "tree" || TREE_ARTWORK.some(tree => tree.id === id);
}

export const DEFAULT_BOUQUET_BACKGROUND = "#350811";

export function needsLightInk(background: string): boolean {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return false;

  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const srgb = Number.parseInt(background.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 0.179;
}
