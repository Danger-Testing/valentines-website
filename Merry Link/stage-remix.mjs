import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

// Keep the shared editor and the tree in sibling directories, just as in this
// checkout. Only tracked frontend files belong in the editable Appstar copy.
async function stage(dest) {
  const files = execFileSync("git", [
    "ls-files", "--full-name", "-z", "--", "../src", "public", "gallery", "*.ts", "*.tsx", "*.css",
    "index.html", "tsconfig.json", "postcss.config.mjs", "app-saves.json", "check-saves.mjs",
  ], { encoding: "utf8" }).split("\0").filter(Boolean);
  for (const file of files) {
    if (file === "src/main.tsx") continue;
    const path = file === "Merry Link/app-saves.json" ? "app-saves.json" : file.replace(/^Merry Link\//, "tree/");
    const target = dest + "/" + path;
    await mkdir(dirname(target), { recursive: true });
    await copyFile("../" + file, target);
  }
  for (const file of ["package-lock.json", "tsconfig.json", "postcss.config.mjs"]) {
    await copyFile("../" + file, dest + "/" + file);
  }
  // Register the same AI drawing contract at the root of each editable copy.
  await copyFile("appstar.scopes.ts", dest + "/appstar.scopes.ts");
  await writeFile(dest + "/tree/appstar.scopes.ts", 'export { ornament } from "../appstar.scopes";\n');
  const pkg = JSON.parse(await readFile("../package.json", "utf8"));
  pkg.scripts = {
    dev: "cd tree && vite",
    build: "cd tree && vite build --outDir ../out --emptyOutDir",
    test: "cd tree && node --test check-saves.mjs",
    typecheck: "tsc -p tree --noEmit",
  };
  await writeFile(dest + "/package.json", JSON.stringify(pkg, null, 2) + "\n");
  await writeFile(dest + "/appstar.json", JSON.stringify({
    buildCommand: "npm run build", outputDirectory: "out",
  }, null, 2) + "\n");
}

// The CLI requires the source directory to be inside the linked project.
// Keep the temporary copy outside out/ and delete it even if upload fails.
const dest = await mkdtemp(".remix-");
try {
  await stage(dest);
  execFileSync("npx", [
    "--yes", "@appstar/cli@0.8.3", "deploy", "out", "--source", dest, ...process.argv.slice(2),
  ], { stdio: "inherit" });
} finally {
  await rm(dest, { recursive: true, force: true });
}
