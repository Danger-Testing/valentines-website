# Link Bouquet

[Make a bouquet](https://appstar.so/apps/link-bouquet-6a8990710eca) · [Browse the gallery](https://link-bouquet-6a8990710eca.dangertesting.app/gallery/) · [Run locally](#run-locally)

A bouquet is a collection of links arranged on flowers. Imagine sending a friend a song from your first road trip, a film you keep quoting and a note about the next trip. You can move the song, change the note and reopen the same link. **One Appstar App Save represents the whole bouquet.**

The editor and gallery are static React pages built with Vite. The [Appstar SDK](https://www.npmjs.com/package/@appstar/sdk) connects both pages to the same identity, saves and sharing features. Four small [Appstar Functions](functions/) handle provider searches.

## What happens when someone shares?

| Person | Experience | What the app does |
| --- | --- | --- |
| Maker | Start as a guest, arrange links, come back later | Keep a browser recovery copy and sync changes to an owned save. |
| Maker | Choose **Get share link** | Finish pending writes, refresh the preview and copy the URL Appstar returns. |
| Signed-in maker | Send to an email address or Appstar handle | Deliver the same save with an optional message. |
| Signed-in maker | Opt into **Publish to Gallery** | Publish to the profile and post the bouquet card to app chat. |
| Recipient | Open the link and choose **Send thanks** | Read the arrangement with viewer permissions and notify the owner once per participant. |

**Sharing a link and publishing are separate choices.** An unlisted link can include a grant in its `#` fragment. Preserve the whole URL. Anyone with that link may be able to open the bouquet, so keep it out of logs and screenshots.

## Follow one bouquet through the SDK

The snippets below show the calls in order. The linked source includes error handling, retries and React lifecycle management.

### 1. Connect once and follow the current selection

[useAppstarPlayer](src/lib/use-appstar-player.ts) connects in the Appstar player and on the standalone site. It subscribes to identity and selection changes, then closes the connection when the page unmounts.

```ts
import { connect } from "@appstar/sdk"

const player = await connect({ appId: listingId })
const viewer = player.auth.current
const selectedId = player.selection.current.savedStateId
```

The sender can write a name on the card. Appstar determines who can edit it. The app checks the save's role and permissions even when an editor URL includes `edit=1`. When a guest signs in, Appstar associates their guest saves with their account.

### 2. Turn the arrangement into a versioned save

[The editor](src/app/HomeClient.tsx) tracks gestures and [local drafts](src/lib/drafts.ts). [The save adapter](src/lib/app-save-bouquet.ts) serializes the title, flower, background, positioned links, paths, names and note. Appstar supplies the save ID, owner, permissions, sharing state and version.

```ts
const payload = arrangementPayload(bouquet)
const save = await player.saves.create({ kind: "bouquet", ...payload, requestId })
const snapshot = await save.read()

// Later, after the maker moves a link
const result = await save.update({
  ...arrangementPayload(editedBouquet),
  expectedVersion: snapshot.version,
})
```

[The autosave writer](src/lib/bouquet-autosave.ts) queues edits and sharing together. A retried create reuses its request ID. If another tab has already saved the same edit, the writer accepts that version. A different edit stops automatic retries so the newer work survives.

### 3. Generate a card and choose an audience

[The browser renderer](src/lib/render-bouquet-preview.ts) draws the flower and link markers onto an 800 × 800 canvas. It encodes a JPEG for the preview. The editor offers built-in flowers and has no image upload control. It can still display raster artwork embedded in older saves.

```ts
await save.setPreview({ image: await renderBouquetPreview(bouquet), alt: title })
const url = await save.shareLink()
```

For [direct delivery](src/components/BouquetDelivery.tsx), the signed-in maker can use `save.send({ to: { handle }, message, requestId })` or supply `{ email }` as the destination. A retry of the same delivery reuses its request ID.

For **Publish to Gallery**, [publication](src/lib/bouquet-publication.ts) makes two calls.

```ts
await save.publishToProfile({ confirmPublicChat: true })
await player.comments.post({ save: save.id })
```

The gallery stores a message UUID for each pending card. Retries reuse that UUID to avoid duplicates. Older receipts without a UUID still check chat before retrying. A browser lock keeps two tabs from posting simultaneously.

### 4. Open the gift and send thanks

[openBouquet](src/lib/app-save-bouquet.ts) uses `player.saves.openCurrent()` for the player's selection or `player.saves.open(slug)` for a specific save. It reads the snapshot and validates the arrangement before rendering embeds. Historical aliases still open through Appstar. Older titles, ornaments and like counts remain readable.

[The recipient controls](src/components/BouquetSaveControls.tsx) call `save.actions.perform("send-thanks")`. The [App Saves declaration](app-saves.json) defines the viewer role, the once-per-participant limit and the notification that takes the owner back to the bouquet. Historical likes stay separate from new thank-you receipts.

[My bouquets](src/components/BouquetLibrary.tsx) uses `player.saves.listMine({ kind: "bouquet", cursor })`. [The gallery](src/app/gallery/GalleryClient.tsx) uses `listPublic` with the same kind and its own cursor. Both read the same underlying saves.

## Search and rich links

[Pasted links](src/components/embeds.tsx) use `player.functions.resolveLink(url)` for rich cards. [Inline search](src/components/ProviderResults.tsx) calls `player.functions.call(name, { query })` using the entries in [appstar.json](appstar.json). People can always paste a URL directly.

| Handler | Who can search | Function secrets |
| --- | --- | --- |
| [searchSpotify](functions/spotify.js) | Signed-in | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` |
| [searchX](functions/twitter.js) | Signed-in | `X_API_BEARER_TOKEN` |
| [searchYouTube](functions/youtube.js) | Anyone | None |
| [searchLetterboxd](functions/letterboxd.js) | Anyone | None |

Spotify uses client credentials. Letterboxd searches IMDb suggestions and resolves the chosen ID to a film URL. Set secrets per function in Studio or pipe a value into `appstar secrets set <function> <name>`. Draft is the default scope. Use `--live` for the published app. Every `VITE_*` value is public.

## Run locally

Use Node.js 24, npm, Bun for tests and the [Appstar CLI](https://www.npmjs.com/package/@appstar/cli) for SDK development. Install dependencies with npm. Start Vite in one terminal and attach the CLI in another from the repository root.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

```sh
npx appstar login
npx appstar dev --port 5173
```

Open the URL printed by the CLI. It discovers [app-saves.json](app-saves.json) at the root. Local delivery goes to the development outbox. Use a hosted preview for network-backed searches, rich cards and email sign-in.

For another listing, register the frontend origin and save declaration there. Set `VITE_APPSTAR_APP_ID` and `VITE_APPSTAR_APP_SLUG` in `.env.local`. The SDK detects the production player automatically. Only set `VITE_APPSTAR_PLAYER_ORIGIN` for a custom development player. Clear overrides before building the default preview.

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Vite writes the editor and gallery to `out/`. For a hosted smoke test, run `node scripts/smoke-link-previews.mjs '<versioned player URL>' '<standalone URL>'` with Playwright available. Set `PLAYWRIGHT_MODULE` or `CHROMIUM_PATH` for custom installations.

## Preview and release

The checked-in project targets **link-bouquet-preview**. Run `appstar deploy --open` to test draft saves. Try creating a guest bouquet, reopening the complete link in another browser, sending thanks and checking that the unlisted bouquet stays out of the gallery. Then test opt-in publication with a signed-in maker.

For the public listing, [the release script](scripts/production-build.mjs) creates a separate project outside the checkout. Use a new directory and review the dry run first.

```sh
export PATH="$PWD/node_modules/.bin:$PATH"
release="$(mktemp -d)/link-bouquet"
node scripts/production-build.mjs "$release" && cd "$release" && appstar deploy out --dry-run --json
```

Confirm app ID `6a899071-0eca-4a3b-aaa9-c9138abfb782` and all four functions. Run `appstar deploy out --json` in the release directory and test the returned versioned URL. Publish the verified deployment with `appstar publish <deployment-id> --no-remix`. The unversioned player uses live saves.

[vercel.json](vercel.json) keeps automatic Git deployments disabled and records redirects for old links. Appstar hosts the app. A Git push alone does not publish a release.
