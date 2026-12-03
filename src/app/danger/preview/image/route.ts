import { loadPublicBouquetPreview } from "@/lib/supabase";
import { renderBouquetArtwork } from "@/lib/server/bouquet-artwork";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("s") ?? "";
  const bouquet = await loadPublicBouquetPreview(slug);
  if (!bouquet)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  const image = await renderBouquetArtwork(bouquet);
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=60",
    },
  });
}
