import type { ArtworkInput } from "./bouquet-artwork";

export interface BouquetTheme {
  title: string;
  freshTitle: string;
  itemName: string;
  storage: string;
  background: string;
  note: string;
  artwork: { id: string; src: string }[];
  preview?: (input: ArtworkInput) => Promise<Blob>;
  externalXSearch?: boolean;
  spotifySuggestions?: { title: string; subtitle: string; url: string }[];
  galleryEmpty: string;
  galleryControls?: boolean;
  create: string;
}

export const theme: BouquetTheme = {
  title: "Link Bouquet",
  itemName: "bouquet",
  freshTitle: "New Link Bouquet",
  storage: "linkbouquet",
  background: "#ffffff",
  note: "A few links I thought you’d enjoy.",
  artwork: ["flowers", "flowers2", "5", "1", "2", "3", "4", "6", "7"].map(id => ({ id, src: "/" + id + ".png" })),
  galleryEmpty: "The garden is waiting to bloom",
  create: "Create a bouquet",
};
