import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { readArrangement } from "../src/lib/app-save-bouquet";
import { getBouquetTitle } from "../src/lib/bouquet-title";

const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const outputs = JSON.parse(readFileSync(process.argv[3], "utf8"));
const bySlug = new Map<string, Set<string>>();
const restricted = new Set<string>();
const likes = new Map<string, number>();
for (const output of outputs) {
  if (!output.slug) {
    if (output.missing?.kind !== "appdrop_snapshot" || output.likes?.length) throw Error("Unexpected output");
    continue;
  }
  if (output.visibility !== "public") restricted.add(output.slug);
  const authors = bySlug.get(output.slug) ?? new Set<string>();
  authors.add(output.user_id);
  bySlug.set(output.slug, authors);
  likes.set(output.slug, (likes.get(output.slug) ?? 0) + (output.likes?.length ?? 0));
}

let repaired = 0;
const slugs = new Set<string>();
for (const row of rows) {
  if (!/^[a-zA-Z0-9_-]{1,200}$/.test(row.slug) || slugs.has(row.slug) ||
      typeof row.is_gallery !== "boolean" || !Number.isFinite(Date.parse(row.created_at))) throw Error("Invalid source");
  slugs.add(row.slug);
  const checksum = createHash("sha256").update(JSON.stringify(row)).digest("hex");
  for (const item of row.items) {
    if (!item.type && item.videoId && item.url) {
      Object.assign(item, { type:"youtube", mediaId:item.videoId, x:50, y:50, rotation:0, scale:1 });
    }
    if (["link","substack","letterboxd"].includes(item.type) && !/^https?:\/\//i.test(item.mediaId)) {
      const fixed = item.mediaId.trim().replace(/^ttps:/i, "https:").replace(/^(https?):\/*/i, "$1://");
      if (!/^https?:\/\//i.test(fixed)) throw Error("Invalid link");
      item.originalMediaId = item.mediaId;
      item.mediaId = fixed;
      repaired++;
    }
  }
  const data = readArrangement({kind:"bouquet",data:row});
  if (data.paths.length !== row.paths.length || data.items.length !== row.items.length) throw Error("Incomplete arrangement");
  const authors = bySlug.get(row.slug);
  const author = authors?.size === 1 && !(row.is_gallery && restricted.has(row.slug)) ? [...authors][0] : null;
  const title = getBouquetTitle(data.from_name || "",data.to_name || "");
  console.log(JSON.stringify({id:row.id,slug:row.slug,created:row.created_at,gallery:row.is_gallery,
    author,title,checksum,data:{...data,image_url:row.image_url,legacyLikes:likes.get(row.slug) || 0}}));
}
for(const slug of bySlug.keys()) if (!slugs.has(slug)) throw Error("Output missing a bouquet");
console.error({rows:slugs.size, repaired});
