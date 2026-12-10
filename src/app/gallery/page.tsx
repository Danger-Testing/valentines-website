import { Metadata } from "next";
import { listingSlug } from "@/lib/danger-bouquet";
import GalleryClient from "./GalleryClient";

export const metadata: Metadata = {
  title: "Gallery - Link Bouquet",
  description: "Browse all the beautiful bouquets created by our community",
  openGraph: {
    title: "Gallery - Link Bouquet",
    description: "Browse all the beautiful bouquets created by our community",
    images: [`/og/app/${listingSlug}/card.jpg`],
  },
};

export default function GalleryPage() {
  return <GalleryClient />;
}
