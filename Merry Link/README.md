# Merry Linkmas

The Christmas edition of Link Bouquet. This directory builds its own editor and gallery and targets the **merry-linkmas** Danger listing. Install dependencies once at the repository root with Node 24 and `npm ci`. The parent project supplies Vite, React, the Danger SDK and the shared editor.

From this directory:

```sh
npm run dev -- --host 127.0.0.1 --port 5197 --strictPort
```

In another terminal in this directory, run `npx @dangertesting/cli@0.3.0 dev --port 5197`. Open the private player URL while signed into Danger. The bare localhost URL does not provide a player session.

```sh
npm test
npm run typecheck
npm run lint
npm run build
npx @dangertesting/cli@0.3.0 deploy out --dry-run
```

The build stages the four shared search handlers in the ignored `functions/` directory. The static output is in `out/`. Set Spotify and X credentials in the Merry Linkmas listing for those searches. Validate the app ID in the dry run against [danger.json](danger.json). The root project's production release script targets Link Bouquet and is not used here.

[theme.ts](theme.ts) supplies artwork, titles, preview rendering and the local storage namespace. [use-scene.tsx](use-scene.tsx) supplies the Christmas controls. The same two aliases in Vite and TypeScript load these in place of the default flower theme. The shared editor handles gestures, ownership, autosave, sharing, and publication. The save kind stays `bouquet`, with optional `ornamentId` and `giftWrapIndex` per link. Unwrapping a gift is local to the viewer.
