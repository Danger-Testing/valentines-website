import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "192.168.1.159"],
  outputFileTracingIncludes: {
    "/danger/preview/image": [
      "flowers",
      "flowers2",
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
    ].map((name) => "./public/" + name + ".png"),
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.instagram.com",
      },
      {
        protocol: "https",
        hostname: "**.cdninstagram.com",
      },
    ],
  },
};

export default nextConfig;
