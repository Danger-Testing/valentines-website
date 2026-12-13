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
  spotifySearch: {
    query: "Last Christmas",
    // Guests can pick these tracks while live Spotify search requires sign-in.
    tracks: [
      { title: "Last Christmas", subtitle: "Wham!", url: "https://open.spotify.com/track/2FRnf9qhLbvw8fu4IBXx78" },
      { title: "Last Christmas", subtitle: "Ariana Grande", url: "https://open.spotify.com/track/5xDrO9DEDJGUQGfyoHvgDJ" },
      { title: "Last Christmas - Remastered", subtitle: "Wham!", url: "https://open.spotify.com/track/6wn2nmFn3wDuiMldRiuRuL" },
    ],
  },
  galleryControls: true,
  galleryEmpty: "The gallery is waiting for its first tree",
  create: "Decorate a tree",
};
