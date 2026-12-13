import { cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import project from "./danger.json" with { type: "json" };

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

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
    "import.meta.env.VITE_DANGER_APP_ID": JSON.stringify(project.appId),
    "import.meta.env.VITE_CARD_IMAGE": JSON.stringify("https://dangertesting.com/og/app/merry-linkmas/card.jpg"),
  },
  build: { outDir: "out", rolldownOptions: { input: ["index.html", "gallery/index.html"] } },
  plugins: [{
    name: "stage-danger-functions",
    async buildStart() {
      // The CLI expects handlers inside the project and outside the static output.
      await cp(here("../functions"), here("./functions"), { recursive: true });
    },
  }],
});
