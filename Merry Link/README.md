# Merry Linkmas

The Christmas edition of Link Bouquet. This directory builds its own editor and gallery and targets the **merry-linkmas** Appstar listing. Install dependencies once at the repository root with Node 24 and `npm ci`. The parent project supplies Vite, React, the Appstar SDK and the shared editor.

New trees start with **Candlelight (1891)**. Under **Customize → Tree style**, choose Candlelight, Vermilion, Silver lights, Pastel or Blue ribbon. Each style links to its [artwork source](public/christmas/trees/CREDITS.md). Changing trees keeps the decorations in place. Existing classic trees, gift-only saves and snow globes keep their original artwork.

Hover over a tree or background color in **Customize** to preview it. Moving away restores your current style. Click or tap to save the change.

Tap a gift or ornament for automatic placement, or drag it from the tray to a spot on the tree. Drop outside the tree to cancel. The link picker opens on Spotify. Type or paste right away, or choose one of the three suggested tracks. Live search begins when you type at least two characters.

You can also paste a URL directly onto the editor to add a random ornament on an available branch. Ornaments swing gently after placement or movement unless you prefer reduced motion.

Use **+** at the end of the tray to paint a glass ornament. In the live Appstar web player, sign in, describe the picture and confirm the AI credit request. You can refine the illustration before attaching a link or changing the selected decoration. Deployment previews offer a sample instead. The SDK generates a design with up to 24 colored shapes. The tree stores only the drawing as a compact ornament ID, so reopening the tree and rendering the share card require no further generation.

The [ornament scope](appstar.scopes.ts) is staged by the Appstar CLI and activated on publication. The editable Remix package includes the same declaration at its root. The touch smoke test runs the SDK worker against a fixed drawing without requesting AI credits.

Letterboxd search uses IMDb suggestions without an API key or a film database. If the IMDb redirect is unavailable, the search function checks the film page against the selected IMDb ID. You can also paste a Letterboxd link directly.

The picker has 12 ornaments and five gifts adapted from [four vintage paintings](public/christmas/ornaments/CREDITS.md). Hover over a decoration to see its source. Existing trees show the new artwork in the same slots, preserving links, positions and gift wrapping behavior.

Each new decoration starts selected. Tap the pencil beside its title to replace the link without moving or rewrapping it. Use Undo to restore the previous link. Choose **Done** or tap the background to add another decoration.

On phones, swipe the picker or tap the grid to see all 17 decorations. Tap the trash icon in the editing row to remove a link. The undo arrow at the top right restores the last addition, move, decoration change or removal. In landscape, the controls sit beside the tree on wider phones.

In **Customize**, choose **Links** to show the cards immediately. Tap **Add link** to add a card. Recipients can open each card in one tap. The display choice is saved with the tree. Switching back to **Decorations** restores the original gifts and ornaments in place.

Choose **Share** to set an optional title, names and holiday note on one screen. Choose **Get share link** and then **Copy link**. Devices that support sharing also offer **Share**. Guests can save the tree to their account afterward.

Choose **Preview tree** in the editor or sharing form to try the whole tree as a recipient. Preview uses the current draft, including names and the holiday note, without creating a share link. Return to editing or sharing to keep working. Each new preview starts with every gift wrapped.

Recipients tap a gift or ornament to reveal a preview on its branch. The preview shifts to avoid neighboring gifts. Tap the card for the full viewer, or tap its close button to leave a thumbnail. The editor's **Preview link** button shows a single card without changing the saved decoration.

Opening the last decoration lights up the tree and reveals the personal note. In **Links** mode the note is visible from the start.

In **Preview tree** and shared trees, the first tap on each decoration plays a short sound. Gifts rustle like wrapping paper. Each of the 12 painted ornaments has its own effect, from the bird’s chirp to the mantel clock’s tick and chime. Opening the link card, editing and Links mode stay silent.

From this directory:

```sh
npm run dev -- --host 127.0.0.1 --port 5197 --strictPort
```

In another terminal in this directory, run `npx appstar dev --port 5197`. Open the private player URL while signed into Appstar. The bare localhost URL does not provide a player session.

```sh
npm test
npm run typecheck
npm run lint
npm run build
npm run preview -- --dry-run
```

Review the public output and the editable source inventory in the dry run. Run `npm run preview` to upload both to the existing Appstar listing. Publishing is a separate step. A direct `appstar deploy out` omits the source Remix needs.

The preview command stages the shared editor in `src/` and the Christmas frontend in `tree/`. Add new frontend files to Git before staging. Appstar writes a copy’s listing ID to its root `appstar.json`. The copy builds with Node 24, `npm ci` and `npm run build`. The editable source excludes server functions and secrets. A remix needs its own provider setup for search. Pasted links still work without it.

With Playwright and Chromium available, run `node smoke-touch.mjs` here to exercise the mobile picker, drag, undo, local recovery and removal in three viewports. The test starts a temporary Vite server and runs without an Appstar account. It accepts the same `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` overrides as the root preview smoke test.

The build stages the four shared search handlers in the ignored `functions/` directory. The static output is in `out/`. Spotify search uses the `SPOTIFY_CLIENT_ID` and `SPOTIFY_CLIENT_SECRET` secrets on the `searchSpotify` Appstar function. The preview and live scopes are separate. Spotify and X searches require a signed-in Appstar account. Guests can paste direct links. Validate the app ID in the dry run against [appstar.json](appstar.json). The root project's production release script targets Link Bouquet and is not used here.

Appstar registers [App Saves](app-saves.json) separately from code deployment. The Merry Linkmas listing already has version 1. For a new listing or a declaration change, verify the target and preserve all required kinds. Increment the version for changes. This setting applies immediately to both preview and live builds.

```sh
settings=$(mktemp)
node -p "JSON.stringify({ appSaves: require('./app-saves.json') })" > "$settings"
npx appstar listing update "$settings"
rm "$settings"
```

[theme.ts](theme.ts) supplies artwork, titles, preview rendering and the local storage namespace. [use-scene.tsx](use-scene.tsx) supplies the Christmas controls. The same two aliases in Vite and TypeScript load these in place of the default flower theme. The shared editor handles gestures, ownership, autosave, sharing, and publication. The save kind stays `bouquet`, with optional `ornamentId` and `giftWrapIndex` per link. Unwrapping a gift is local to the viewer.
