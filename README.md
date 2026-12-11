# Link Bouquet

Link Bouquet is a static React app. Danger App Saves stores bouquets, artwork, ownership, sharing, gallery publication and thank-you receipts. Unfinished edits stay in the browser. Cards for websites, Substack and Letterboxd use `danger.functions.resolveLink(url)`. The add-link drawer searches X, Spotify, YouTube and Letterboxd through Danger Functions. The provider's own search and direct URL entry are available throughout.

## Development

Run `npm ci` and `npm run dev`. For SDK access, register the frontend origin and the [App Saves manifest](staging/app-saves.json) on the development listing. Set `VITE_DANGER_PLAYER_ORIGIN`, `VITE_DANGER_APP_ID` and `VITE_DANGER_APP_SLUG` to target that listing. The default build targets the private Link Bouquet preview.

Run `npm test` (requires Bun), `npm run typecheck` and `npm run lint`. Run `npm run build` to generate the editor and gallery in `out/`.

## Search functions

The project registers four server entries in `danger.json`. Build with SDK 0.9.1 and deploy with Danger CLI 0.2.1 or later. Keep provider credentials in Danger. `VITE_*` settings are public.

| Function | Danger secret names | Caller |
| --- | --- | --- |
| `searchX` | `X_API_BEARER_TOKEN` | Signed-in |
| `searchSpotify` | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` | Signed-in |
| `searchYouTube` | None | Guest or signed-in |
| `searchLetterboxd` | None | Guest or signed-in |

Set each credential on its own function through Studio or `danger secrets set <function> <name>` with the value on stdin. The default scope is draft. Add `--live` for the published app. Spotify uses the client credentials flow. Letterboxd searches IMDb suggestions and resolves the selected IMDb ID to the canonical Letterboxd film URL.

## Danger preview

Run `danger login` and `danger deploy --open` from the repository root. The checked-in `danger.json` targets the private `link-bouquet-preview` listing. The standalone build and versioned player use the same draft saves. Keep the whole share link, including its fragment, when sending an unlisted bouquet.

## Self-hosted rehearsal

Build the `site` target in [staging/Dockerfile](staging/Dockerfile) with `DANGER_PLAYER_ORIGIN`, `DANGER_APP_ID` and `DANGER_APP_SLUG`. Set the same player origin and slug at runtime. Nginx serves the static files and redirects old bouquet links to the player.

## Migration and browser rehearsal

The examples below use the original listing ID in an isolated rehearsal environment. Use the ID and slug registered in that environment for both the site build and importer.

For a migration rehearsal, export the synthetic legacy rows and run the platform importer from the local or staging API checkout:

```sh
bun staging/export-fixtures.ts --gallery-count 52 > /tmp/bouquet-fixtures.json
# From the Danger platform apps/api directory
node ace app-saves:import 6a899071-0eca-4a3b-aaa9-c9138abfb782 /tmp/bouquet-fixtures.json
```

Use `--input <file>` for another local fixture file in the same row format. Tag rows from the legacy creator-secret flow with `ownerProofFormat: "creator-secret-sha256-128"` to import the digest already present in the slug. Untagged rows retain viewer access through their aliases. Danger automatically transfers guest-owned SDK saves when the guest signs in. The importer can rerun against the same fixture set.

Exercise the registered listing, direct site and crawler responses with a disposable verified account, Mailpit and Playwright installed:

```sh
BOUQUET_PAGINATED=1 BOUQUET_PLAYER_ORIGIN=http://127.0.0.1:4342 \
BOUQUET_APP_ORIGIN=http://localhost:4362 MAILPIT_ORIGIN=http://127.0.0.1:51325 \
BOUQUET_TEST_EMAIL=sam@example.test node staging/smoke.mjs
```

Set `PLAYWRIGHT_MODULE` to an installed Playwright module path and `CHROME_CHANNEL=chrome` to use system Chrome. The pagination check uses the extra gallery fixtures. The browser check creates guest bouquets, checks ownership after sign-in, publishes to the profile, and posts a card to app chat as a separate action.

To check rich cards on a fresh Danger preview, run `node staging/smoke-link-previews.mjs '<player URL>' '<standalone URL>'` with Playwright available. Each signed-out browser opens the cached 1001.digital card and triggers an independent import of the Vite guide. Set `CHROMIUM_PATH` to use a system Chromium.

## Production releases

Keep the checked-in project linked to the private preview. From this checkout run
`node scripts/production-build.mjs /absolute/path/to/new-release` using a new directory outside the repository.
From the generated directory run `danger deploy out --dry-run --json`, verify the original app ID
`6a899071-0eca-4a3b-aaa9-c9138abfb782` and all four functions, then `danger deploy out --json`.
Test the returned versioned URL. After the one-time migration, publish a verified deployment using
`danger publish <deployment-id> --no-remix`. The unversioned player uses live saves.

Use the SDK to create bouquets and share the URL returned by the save handle, including any grant fragment.
The old direct Supabase insertion instructions are obsolete. Historical creator-secret claims are disabled.
