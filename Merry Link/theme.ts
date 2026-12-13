import type { BouquetTheme } from "../src/lib/theme";
import { CHRISTMAS_ARTWORK, DEFAULT_BOUQUET_BACKGROUND } from "./artwork";
import { renderChristmasPreview } from "./preview";

export const theme: BouquetTheme = {
  title: "Merry Linkmas",
  freshTitle: "My Christmas tree",
  storage: "merry-linkmas",
  background: DEFAULT_BOUQUET_BACKGROUND,
  note: "",
  artwork: [...CHRISTMAS_ARTWORK],
  preview: renderChristmasPreview,
  galleryControls: true,
  galleryEmpty: "The gallery is waiting for its first tree",
  create: "Decorate a tree",
};
