import { createClient } from "@supabase/supabase-js";
import {
  listingId,
  listingSlug,
  playerOrigins,
  publishSuffix,
} from "@/lib/danger-bouquet";

// Check that the gallery writer is configured before creating a discussion comment.
export function HEAD() {
  const ready =
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY;
  return new Response(null, {
    status: ready ? 204 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function POST(request: Request) {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return new Response(null, { status: 400 });
  }
  const { slug, secret, clientMessageId, viewerId, playerOrigin } =
    payload ?? {};
  if (
    typeof slug !== "string" ||
    !/^[a-z]+-[a-z]+-[0-9a-f]{32}$/.test(slug) ||
    typeof secret !== "string" ||
    !/^[0-9a-f-]{36}$/.test(secret) ||
    typeof clientMessageId !== "string" ||
    !/^[0-9a-f-]{36}$/.test(clientMessageId) ||
    !Number.isSafeInteger(viewerId) ||
    viewerId < 1 ||
    !playerOrigins.includes(playerOrigin)
  )
    return new Response(null, { status: 400 });
  if (!slug.endsWith("-" + (await publishSuffix(secret))))
    return new Response(null, { status: 403 });

  // A receipt for this exact public comment proves the signed-in publication happened.
  const receipt = await fetch(
    playerOrigin +
      "/api/v1/apps/" +
      listingId +
      "/comments/by-client/" +
      viewerId +
      "/" +
      clientMessageId,
    {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!receipt.ok)
    return new Response(null, { status: receipt.status === 404 ? 409 : 503 });
  const { data: comment } = await receipt.json();
  const url = new URL("/apps/" + listingSlug, playerOrigin);
  url.searchParams.set("s", slug);
  if (
    !comment ||
    comment.appId !== listingId ||
    comment.creatorId !== viewerId ||
    comment.removedAt ||
    comment.body !== url.href
  )
    return new Response(null, { status: 409 });

  const dbUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!dbUrl || !key) return new Response(null, { status: 503 });
  const db = createClient(dbUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db
    .from("bouquets")
    .update({ is_gallery: true })
    .eq("slug", slug)
    .select("slug")
    .maybeSingle();
  return new Response(null, { status: error ? 503 : data ? 204 : 404 });
}
