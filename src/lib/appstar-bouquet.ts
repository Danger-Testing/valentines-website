import project from "../../appstar.json";
export const listingId = import.meta.env.VITE_APPSTAR_APP_ID || project.appId;
// The SDK recognizes production players. Only override it for a custom dev player.
export const devPlayerOrigin = import.meta.env.DEV ? import.meta.env.VITE_APPSTAR_PLAYER_ORIGIN : undefined;
export const playerOrigin = devPlayerOrigin || "https://appstar.so";

export type PendingPublication = {
  slug: string;
  clientMessageId: string;
  viewerId: number | null;
  url: string;
};
