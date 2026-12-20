// Hosted copies resolve their own listing. External hosts pass a UUID at build time.
export const listingId = import.meta.env.VITE_APPSTAR_APP_ID || "auto";
// The SDK recognizes production players. Only override it for a custom dev player.
export const devPlayerOrigin = import.meta.env.DEV ? import.meta.env.VITE_APPSTAR_PLAYER_ORIGIN : undefined;
export const playerOrigin = devPlayerOrigin || "https://appstar.so";

export type PendingPublication = {
  slug: string;
  clientMessageId: string;
  viewerId: number | null;
  url: string;
};
