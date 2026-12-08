import "@/app/globals.css";
import { dieGrotesk } from "@/app/fonts";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Link Bouquet", icons: "/favicon.ico" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={dieGrotesk.variable}>
      <body className={`${dieGrotesk.className} antialiased`}>{children}</body>
    </html>
  );
}
