import { getBouquetTitle } from "@/lib/bouquet-title";
import { loadPublicBouquetPreview } from "@/lib/supabase";

export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("s") ?? "";
  const bouquet = await loadPublicBouquetPreview(slug);
  if (!bouquet)
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  return Response.json(
    {
      title: getBouquetTitle(bouquet.from_name || "", bouquet.to_name || ""),
      imageUrl: "/danger/preview/image?" + new URLSearchParams({ s: slug }),
      width: 800,
      height: 800,
    },
    { headers: { "Cache-Control": "public, max-age=60" } },
  );
}
