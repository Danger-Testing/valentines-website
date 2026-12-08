import type { Metadata } from "next";
import GalleryPage, { metadata as gallery } from "@/app/gallery/page";
import { listingSlug } from "@/lib/danger-bouquet";

export const metadata: Metadata = {
  ...gallery,
  openGraph: {
    ...gallery.openGraph,
    images: [new URL("/og/app/" + listingSlug + "/card.jpg", process.env.NEXT_PUBLIC_DANGER_PLAYER_ORIGIN).href],
  },
};
export default GalleryPage;
