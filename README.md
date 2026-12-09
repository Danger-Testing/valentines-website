# Link Bouquet

Create a floral collection of links, keep a local draft, and share a recipient view.

## Development

Install with `npm ci`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`, then run `npm run dev`.

`npm run typecheck`, `npm run lint`, and `npm test` cover TypeScript, lint, and regression tests. Tests use Bun. The privacy test runs in a disposable embedded Postgres database and never connects to production. `npm run build` checks the production build.

## Browser verification with disposable data

Run `npm run test:fixtures` in one terminal. In another, start the app with:

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4110 NEXT_PUBLIC_SUPABASE_ANON_KEY=local-test-key npm run dev -- --port 3108
```

The test service supplies 145 public bouquets, supports saving and lookup, and keeps changes only in memory. Restart it to reset. A request to `http://127.0.0.1:4110/fail-next` makes its next request fail, for testing retry behavior. Never use these environment overrides for a deployment.

Verify adding a link, refreshing and resuming, removing and undoing with Cmd/Ctrl+Z, note paste, save/copy/preview/keep editing, missing links, gallery retry, loading a second page, tile navigation, and mobile flower controls. Production writes are unnecessary for these checks. The original welcome card, flower palette, translucent forms, and garden view are retained.

For mobile forms, check 390px and 320px widths, then reduce the viewport height to 420px, 300px, and 220px to check the space available above a keyboard. Inputs should remain at least 16px, form content should scroll, and Add/Close and Back/Save should remain visible. Test an invalid link and then correct it; the field and its error should stay visible. Dialogs follow `visualViewport` resize/scroll events, including zoom and horizontal panning. Automated tests simulate keyboard resizing without a layout resize, keyboard dismissal, zoom, rotation, and cleanup. Desktop resizing does not emulate a real iOS keyboard; device checks should cover keyboard opening/closing, rotation, and intentional pinch zoom. Embedded apps also depend on their host sizing the iframe to the visible screen.

For touch gestures, verify tapping with small finger movement, dragging a card then tapping it, removing a scaled card, and dragging from a gallery tile then tapping it. Pointer events use a 6px drag threshold, capture after dragging begins, and cancel cleanly when interrupted. The gallery supports one-finger panning and two-finger zoom around the midpoint. Gesture tests cover tap/drag separation, cancellation, pinch limits, and lifting one finger without a camera jump. Physical multi-touch remains a separate device check.

## Database privacy rollout

See [supabase/README.md](supabase/README.md) for the required deployment order and migration. Unlisted bouquets are available to anyone holding their full URL. Only opted-in bouquets should be enumerable in the gallery. The migration must be applied after the updated client and any other consumers are ready.

## Link previews

Preview routes accept public HTTP(S) pages only. DNS addresses are validated during the actual connection, every redirect is revalidated, requests time out after eight seconds, and HTML is capped at 512 KiB. Successful results are cached in a bounded in-process cache for five minutes. The Letterboxd route accepts only Letterboxd hosts.

## Danger player

The registered app opens saved bouquets from the player's `?s=<slug>` link.
Direct `?b=<slug>` and legacy Appdrop embeds still work. Standalone sign-in
uses https://dangertesting.com. Gallery publication requires a comment receipt from that same origin.

Set the bouquet project's **server-only** `SUPABASE_SERVICE_ROLE_KEY` in the
hosting environment. The publish route verifies the creator's save secret and
the signed-in Danger discussion comment before marking the original row public.
The client stores a pending publication in its browser until both writes finish.
Existing bouquets and link recipients never receive the creator secret.

The pinned SDK tarball in `vendor/` is the platform workspace's npm pack output
for the version pinned in package.json. It is included so builds work before an npm registry release.

## App Saves staging pilot

**Platform dependency.** Running this pilot requires the App Saves API and player support from [Danger-Testing/platform#114](https://github.com/Danger-Testing/platform/pull/114). Deploy the platform change and register this app’s manifest before enabling the pilot.

The staging site uses Danger for bouquet state, same-device guest recovery, account claims, sharing, the public gallery, artwork, and action receipts. It serves the editor and gallery as static files. The companion provides the three existing metadata and search routes. Spotify and X search read `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET`, and `X_API_BEARER_TOKEN` from the companion environment. The site and companion require no Supabase credentials.

Build the site and companion from the repository root:

```sh
npm ci
NEXT_PUBLIC_DANGER_PLAYER_ORIGIN=http://127.0.0.1:4342 npm run build:staging
npm run build:companion
```

The static output is in `staging/site/out`. Use the `site` and `companion` targets in `staging/Dockerfile` for deployment. Supply the same exact `DANGER_PLAYER_ORIGIN` as a site build argument and runtime environment variable. At runtime, `BOUQUET_COMPANION` resolves to the companion's host and port. Register the static origin and publish `staging/app-saves.json` for the Link Bouquet listing. The site forwards legacy `?b=<slug>` links to the player's `?s=<slug>` route so crawlers and visitors use Danger's current sharing policy. New unlisted links keep the access grant in the URL fragment. Share the complete SDK-returned link. Its query can identify preview artwork when the owner enables that option.

For a migration rehearsal, export the synthetic Supabase rows and run the platform importer from the local or staging API checkout:

```sh
bun staging/export-fixtures.ts --gallery-count 52 > /tmp/bouquet-fixtures.json
# From the Danger platform apps/api directory
node ace app-saves:import 6a899071-0eca-4a3b-aaa9-c9138abfb782 /tmp/bouquet-fixtures.json
```

Use `--input <file>` for another local fixture file in the same row format. Tag rows from the legacy creator-secret flow with `ownerProofFormat: "creator-secret-sha256-128"` to import the digest already present in the slug. Untagged rows retain viewer access through their aliases. Owners can explicitly claim earlier bouquets from My bouquets on a device with the original browser storage. The importer can rerun against the same fixture set.

Exercise the registered listing, direct site and crawler responses with a disposable verified account, Mailpit and Playwright installed:

```sh
BOUQUET_PAGINATED=1 BOUQUET_PLAYER_ORIGIN=http://127.0.0.1:4342 \
BOUQUET_APP_ORIGIN=http://localhost:4362 MAILPIT_ORIGIN=http://127.0.0.1:51325 \
BOUQUET_TEST_EMAIL=sam@example.test node staging/smoke.mjs
```

Set `PLAYWRIGHT_MODULE` to an installed Playwright module path and `CHROME_CHANNEL=chrome` to use system Chrome. The pagination check uses the extra gallery fixtures. Set `BOUQUET_LIVE_MEDIA=1` to search Letterboxd through the companion and add a real result. The browser check creates guest bouquets, claims them on explicit confirmation, publishes one through a discussion comment and withdraws its gallery and profile access.
