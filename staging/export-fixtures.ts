import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { renderBouquetArtwork } from "../src/lib/server/bouquet-artwork";
import { getBouquetTitle } from "../src/lib/bouquet-title";
import { readArrangement } from "../src/lib/app-save-bouquet";

const { values } = parseArgs({ options: {
  input: { type: "string" },
  "gallery-count": { type: "string", default: "0" },
} });
const galleryCount = Number(values["gallery-count"]);
if (!Number.isSafeInteger(galleryCount) || galleryCount < 0 || galleryCount > 150) {
  throw new Error("Provide a gallery-count between 0 and 150.");
}
if (values.input && galleryCount) throw new Error("Extra gallery entries use the bundled fixtures only.");
const input = values.input ?? new URL("./fixtures/bouquets.json", import.meta.url);
const rows: unknown = JSON.parse(await readFile(input, "utf8"));
if (!Array.isArray(rows)) throw new Error("Expected an array of bouquet fixtures.");
const output = [];
for (const row of rows) {
  if (!row || typeof row.slug !== "string" || !row.slug || typeof row.is_gallery !== "boolean") {
    throw new Error("Expected a legacy bouquet slug and gallery flag.");
  }
  const ownerDigest = row.ownerProofFormat === "creator-secret-sha256-128"
    ? /^[a-z]+-[a-z]+-([a-f0-9]{32})$/.exec(row.slug)?.[1] : undefined;
  if (row.ownerProofFormat !== undefined && !ownerDigest) {
    throw new Error("Unrecognized legacy owner proof format.");
  }
  const data = readArrangement({ kind: "bouquet", data: row });
  const title = getBouquetTitle(data.from_name || "", data.to_name || "");
  const image = await renderBouquetArtwork(data);
  const entry = {
    alias: row.slug, kind: "bouquet", title, data,
    audience: row.is_gallery ? "public" : "unlisted",
    role: "viewer", publicRole: "viewer", inGallery: row.is_gallery,
    preview: { type: "image/jpeg", data: image.toString("base64"), alt: title },
    ...(ownerDigest ? { ownerProofHash: { algorithm: "sha256-128", digest: ownerDigest } } : {}),
  };
  output.push(entry);
  if (!values.input && row.slug === "fixture-bouquet-public") {
    for (let i = 0; i < galleryCount; i++) {
      output.push({ ...entry, alias: "fixture-bouquet-gallery-" + i });
    }
  }
}
process.stdout.write(JSON.stringify(output));
