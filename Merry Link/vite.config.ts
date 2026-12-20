import { existsSync, readFileSync } from "node:fs";
import { cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// CLI checkouts link appstar.json at the root of the editable copy.
// Older standalone hosts do not serve the SDK's /runtime.json endpoint.
const original = existsSync(here("./appstar.json"));
const config = here(original ? "./appstar.json" : "../appstar.json");
const { appId } = JSON.parse(readFileSync(config, "utf8"));

export default defineConfig({
  resolve: {
    alias: {
      "@/lib/theme": here("./theme.ts"),
      "@/app/use-scene": here("./use-scene.tsx"),
      "@": here("../src"),
    },
  },
  server: { fs: { allow: [here("../")] } },
  define: {
    "import.meta.env.VITE_APPSTAR_APP_ID": JSON.stringify(appId || "auto"),
    "import.meta.env.VITE_CARD_IMAGE": JSON.stringify("https://appstar.so/og/app/merry-linkmas/card.jpg"),
  },
  build: { outDir: "out", rolldownOptions: { input: ["index.html", "gallery/index.html"] } },
  plugins: original ? [{
    name: "stage-appstar-functions",
    async buildStart() {
      await cp(here("../functions"), here("./functions"), { recursive: true });
    },
  }] : [],
});
