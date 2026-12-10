# Link Bouquet

Arrange links into a bouquet, add a note, and send someone the arrangement. The static editor and gallery use the published Danger SDK. Danger App Saves stores the arrangement, artwork, audience, ownership, gallery publication and thank-you receipts. Unfinished drafts stay in the browser. The media companion handles link previews and provider search.

## Development

Install with `npm ci`. Run `npm run dev:companion` and `npm run dev` in separate terminals. The dev server proxies the three media endpoints to the companion on port 4363. Spotify and X search read `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` and `X_API_BEARER_TOKEN` from the companion environment.

For working saves, register the frontend origin and [App Saves manifest](staging/app-saves.json) on the development Danger listing. Set the following variables when starting or building the frontend. The default listing is the unlisted Link Bouquet pilot on dangertesting.com.

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_DANGER_PLAYER_ORIGIN` | Exact Danger player origin |
| `NEXT_PUBLIC_DANGER_APP_ID` | Registered listing UUID |
| `NEXT_PUBLIC_DANGER_APP_SLUG` | Slug of the same listing |

Run `npm test` (requires Bun), `npm run typecheck`, and `npm run lint`. Build the static site with `npm run build` and the companion with `npm run build:companion`. The site output is in `out/`.

## Danger preview

Run `danger login` and `danger deploy --open` from the repository root. The checked-in `danger.json` builds the static site for the private `link-bouquet-preview` listing and uploads `out/`. The standalone build URL and the versioned player URL use the same Danger draft saves. Keep the whole share link, including its fragment, when sending an unlisted bouquet.

The CLI uploads static files. Provider search and link metadata need the media companion described below. Automatic Vercel Git deployments are disabled for the migrated app.

## Self-hosted rehearsal

Use the `site` and `companion` targets in [staging/Dockerfile](staging/Dockerfile). Pass `DANGER_PLAYER_ORIGIN`, `NEXT_PUBLIC_DANGER_APP_ID` and `DANGER_APP_SLUG` when building the site. At runtime, set the same `DANGER_PLAYER_ORIGIN` and `DANGER_APP_SLUG`, and point `BOUQUET_COMPANION` at the companion host and port. Nginx serves the static site, proxies the media endpoints and redirects old bouquet links to the player. Unlisted share links must retain their full SDK-returned fragment.

## Migration and browser rehearsal

The examples below use the original listing ID in an isolated rehearsal environment. Use the ID and slug registered in that environment for both the site build and importer.

For a migration rehearsal, export the synthetic legacy rows and run the platform importer from the local or staging API checkout:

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
