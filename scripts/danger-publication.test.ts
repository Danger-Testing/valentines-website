import { afterEach, expect, test } from "bun:test";
import {
  listingId,
  listingSlug,
  publishSuffix,
} from "../src/lib/danger-bouquet";
import { POST } from "../src/app/api/bouquets/publish/route";

const realFetch = globalThis.fetch;
const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const oldUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
afterEach(() => {
  globalThis.fetch = realFetch;
  if (oldKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  else process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  if (oldUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = oldUrl;
});

test("only the holder of the save secret and a matching signed-in comment can publish the original row", async () => {
  const secret = crypto.randomUUID();
  const slug = "rosa-alba-" + (await publishSuffix(secret));
  const viewerId = 12;
  const clientMessageId = crypto.randomUUID();
  const playerOrigin = "https://dangertesting.com";
  let removed = true,
    lookups = 0,
    updates = 0;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://fixture.invalid";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-server-key";
  globalThis.fetch = (async (input, init) => {
    const url = new URL(input.toString());
    if (url.origin === playerOrigin) {
      expect(url.pathname).toBe(
        `/api/v1/apps/${listingId}/comments/by-client/${viewerId}/${clientMessageId}`,
      );
      lookups++;
      return Response.json({
        data: {
          appId: listingId,
          creatorId: viewerId,
          removedAt: removed ? "today" : null,
          body: `${playerOrigin}/apps/${listingSlug}?s=${slug}`,
        },
      });
    }
    expect(init?.method).toBe("PATCH");
    expect(url.searchParams.get("slug")).toBe("eq." + slug);
    expect(JSON.parse(String(init?.body))).toEqual({ is_gallery: true });
    updates++;
    return Response.json([{ slug }]);
  }) as typeof fetch;
  const submit = (proof: string, origin = playerOrigin) =>
    POST(
      new Request("http://fixture/api/bouquets/publish", {
        method: "POST",
        body: JSON.stringify({
          slug,
          secret: proof,
          viewerId,
          clientMessageId,
          playerOrigin: origin,
        }),
      }),
    );
  expect((await submit(secret, "https://danger-web.1001.digital")).status).toBe(400);
  expect((await submit(crypto.randomUUID())).status).toBe(403);
  expect(lookups).toBe(0);
  expect((await submit(secret)).status).toBe(409);
  expect(updates).toBe(0);
  removed = false;
  expect((await submit(secret)).status).toBe(204);
  expect((await submit(secret)).status).toBe(204);
  expect(updates).toBe(2);
});
