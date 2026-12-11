import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import sharp from "sharp";
import { describeArtwork, type ArtworkInput } from "../src/lib/bouquet-artwork";

const [input, directory] = process.argv.slice(2);
const rows: ArtworkInput[] = JSON.parse(readFileSync(input, "utf8"));
const flowers = new Map<string, Promise<Buffer>>();
const seen = new Set<string>();
async function worker() {
  for (;;) {
    const row = rows.pop();
    if (!row) return;
    const { filename, width, background, overlay } = describeArtwork(row);
    const key = createHash("sha256").update(JSON.stringify([filename, background, overlay])).digest("hex");
    console.log(JSON.stringify([(row as ArtworkInput & {id:string}).id, key]));
    const out = join(directory, key);
    if (seen.has(key) || existsSync(out)) continue;
    seen.add(key);
    if (!flowers.has(filename)) flowers.set(filename, sharp(join("public", filename)).resize(width,800,{fit:"contain",background:"#00000000"}).png().toBuffer());
    const pixels = await sharp({create:{width:800,height:800,channels:3,background}})
      .composite([{input:await flowers.get(filename)!, gravity:"centre"},{input:Buffer.from(overlay)}])
      .removeAlpha().raw().toBuffer({resolveWithObject:true});
    const image=sharp(pixels.data,{raw:pixels.info});
    const full=await image.clone().webp({effort:1}).toBuffer();
    const thumb=await image.resize(360).webp({effort:1}).toBuffer();
    writeFileSync(out+".tmp",JSON.stringify([full.toString("base64"),thumb.toString("base64")]),{mode:0o600});
    renameSync(out+".tmp",out);
  }
}
await Promise.all(Array.from({length:6},worker));
