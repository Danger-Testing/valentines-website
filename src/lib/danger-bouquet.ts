export const listingId = process.env.NEXT_PUBLIC_DANGER_APP_ID || "b516376b-cdc9-4da3-9165-34a1b4bb94c2";
export const listingSlug = process.env.NEXT_PUBLIC_DANGER_APP_SLUG || "link-bouquet-saves-pilot-b516376b";
export const playerOrigin = process.env.NEXT_PUBLIC_DANGER_PLAYER_ORIGIN || "https://dangertesting.com";

export type PendingPublication = {
  slug: string;
  clientMessageId: string;
  viewerId: number | null;
  url: string;
};

// The save secret stays in the creator's browser. The shareable slug contains only its digest.
export async function publishSuffix(secret: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  return Array.from(new Uint8Array(digest).slice(0, 16), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
