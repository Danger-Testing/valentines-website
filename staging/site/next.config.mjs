import { fileURLToPath } from "node:url";

const playerOrigin = process.env.NEXT_PUBLIC_DANGER_PLAYER_ORIGIN;
if (!playerOrigin || new URL(playerOrigin).origin !== playerOrigin) {
  throw new Error("Provide the exact Danger player origin in NEXT_PUBLIC_DANGER_PLAYER_ORIGIN.");
}

const config = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: { root: fileURLToPath(new URL("../../", import.meta.url)) },
  env: {
    NEXT_PUBLIC_DANGER_APP_SAVES: "1",
    NEXT_PUBLIC_SUPABASE_URL: "",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
  },
};

export default config;
