import type { Metadata, Viewport } from "next";
import "./globals.css";
import { listingSlug, playerOrigin } from "@/lib/danger-bouquet";
import { dieGrotesk } from "./fonts";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "Link Bouquet",
  description:
    "Create and share beautiful bouquets of your favorite links - YouTube videos, Spotify tracks, Instagram posts and more.",
  metadataBase: new URL(playerOrigin),
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "Link Bouquet",
    description: "Create and share beautiful bouquets of your favorite links",
    type: "website",
    siteName: "Link Bouquet",
    url: `/apps/${listingSlug}`,
    images: [
      {
        url: `/og/app/${listingSlug}/card.jpg`,
        width: 1200,
        height: 630,
        alt: "Link Bouquet",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Link Bouquet",
    description: "Create and share beautiful bouquets of your favorite links",
    images: [`/og/app/${listingSlug}/card.jpg`],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={dieGrotesk.variable}>
      <body className={`${dieGrotesk.className} antialiased`}>
        {children}
      </body>
    </html>
  );
}
