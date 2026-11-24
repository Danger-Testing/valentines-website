import localFont from "next/font/local";

export const dieGrotesk = localFont({
  src: [
    {
      path: "./fonts/DieGrotesk-C-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "./fonts/DieGrotesk-C-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/DieGrotesk-C-Italic.ttf",
      weight: "400",
      style: "italic",
    },
    {
      path: "./fonts/DieGrotesk-C-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/DieGrotesk-C-MediumItalic.ttf",
      weight: "500",
      style: "italic",
    },
    {
      path: "./fonts/DieGrotesk-C-Bold.ttf",
      weight: "700",
      style: "normal",
    },
    {
      path: "./fonts/DieGrotesk-C-BoldItalic.ttf",
      weight: "700",
      style: "italic",
    },
  ],
  variable: "--font-die-grotesk",
  display: "swap",
});
