export const listingId = process.env.NEXT_PUBLIC_DANGER_APP_ID || "6a899071-0eca-4a3b-aaa9-c9138abfb782";
export const listingSlug = process.env.NEXT_PUBLIC_DANGER_APP_SLUG || "link-bouquet-6a8990710eca";
export const playerOrigins = [
  "https://dangertesting.com",
];

export type PendingPublication = {
  slug: string;
  secret: string;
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
