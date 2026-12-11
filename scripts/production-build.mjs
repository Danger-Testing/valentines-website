import { build } from "vite";
import { mkdir, readFile, writeFile, cp } from "node:fs/promises";
import { resolve, relative } from "node:path";

const target = resolve(process.argv[2] || ".");
if (!relative(process.cwd(), target).startsWith("../")) {
  throw Error("Provide an empty release directory outside the checkout.");
}
const project = JSON.parse(await readFile("danger.json", "utf8"));
delete project.buildCommand;
project.appId = "6a899071-0eca-4a3b-aaa9-c9138abfb782";
process.env.VITE_DANGER_APP_ID = project.appId;
process.env.VITE_DANGER_APP_SLUG = "link-bouquet-6a8990710eca";
process.env.VITE_DANGER_PLAYER_ORIGIN = "https://dangertesting.com";
await mkdir(target, { mode: 0o700 });
await build({ build: { outDir: resolve(target, "out") } });
await cp("functions", resolve(target, "functions"), { recursive: true });
await writeFile(resolve(target, "danger.json"), JSON.stringify(project, null, 2));
