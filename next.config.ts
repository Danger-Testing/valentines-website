import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string): NextConfig {
  const local = phase === PHASE_DEVELOPMENT_SERVER;
  return {
    ...(local ? {
      async rewrites() {
        return [{
          source: "/api/:route(og|letterboxd|search)",
          destination: "http://127.0.0.1:4363/api/:route",
        }];
      },
    } : { output: "export" }),
    trailingSlash: true,
    images: { unoptimized: true },
  };
}
