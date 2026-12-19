// Hosted copies resolve their own listing. External hosts pass a UUID at build time.
export const listingId = import.meta.env.VITE_DANGER_APP_ID || "auto";
// Let the SDK select the trusted embedding site unless a development player is configured.
const configuredOrigin = import.meta.env.VITE_DANGER_PLAYER_ORIGIN;
export const parentOrigin = configuredOrigin === "https://dangertesting.com" || configuredOrigin === "https://appstar.so"
  ? undefined : configuredOrigin || undefined;
export const playerOrigin = parentOrigin || "https://appstar.so";

export type PendingPublication = {
  slug: string;
  clientMessageId: string;
  viewerId: number | null;
  url: string;
};
