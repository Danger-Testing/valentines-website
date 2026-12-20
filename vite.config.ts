import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const player = mode === "development" && env.VITE_APPSTAR_PLAYER_ORIGIN || "https://appstar.so";
  const slug = env.VITE_APPSTAR_APP_SLUG || "link-bouquet-preview";
  return {
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: { "import.meta.env.VITE_CARD_IMAGE": JSON.stringify(new URL(`/og/app/${slug}/card.jpg`, player).href) },
    build: { outDir: "out", rolldownOptions: { input: ["index.html", "gallery/index.html"] } },
  };
});
