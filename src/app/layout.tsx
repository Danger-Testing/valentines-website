import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import Script from "next/script";
import "./globals.css";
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
  metadataBase: new URL("https://linkbouquet.com"),
  icons: {
    icon: "/favicon.ico",
  },
  openGraph: {
    title: "Link Bouquet",
    description: "Create and share beautiful bouquets of your favorite links",
    type: "website",
    siteName: "Link Bouquet",
    url: "https://linkbouquet.com",
    images: [
      {
        url: "/og.png",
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
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={dieGrotesk.variable}>
      <head>
        <Script id="legacy-appdrop" strategy="beforeInteractive">{`
          if (window.parent !== window && window.name.startsWith("appdrop-world:")) {
            const script = document.createElement("script");
            script.src = "https://www.appdrop.com/appdrop-sdk.js";
            document.head.appendChild(script);
          }
        `}</Script>
      </head>
      <body className={`${dieGrotesk.className} antialiased`}>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
