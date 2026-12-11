import project from "../../danger.json";
export const listingId = import.meta.env.VITE_DANGER_APP_ID || project.appId;
export const playerOrigin = import.meta.env.VITE_DANGER_PLAYER_ORIGIN || "https://dangertesting.com";

export type PendingPublication = {
  slug: string;
  clientMessageId: string;
  viewerId: number | null;
  url: string;
};
