import { after, test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement, useState } from "react";
import { stat } from "node:fs/promises";
import { renderToStaticMarkup } from "react-dom/server";

// Resolve the shared modules with the same theme aliases as the browser.
const server = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});
after(() => server.close());
const { arrangementPayload, readArrangement } = await server.ssrLoadModule("@/lib/app-save-bouquet");
const { matchesArrangement, validDraft } = await server.ssrLoadModule("@/lib/drafts");
const { decorationSource, isGift } = await server.ssrLoadModule("/ornaments.ts");

const link = {
  id: "song", type: "link", mediaId: "https://example.org",
  x: 50, y: 43, scale: 0.8, rotation: 0, ornamentId: "star", giftWrapIndex: 2,
};
const draft = {
  version: 1, items: [link], flowerImage: "tree", bgColor: "#350811",
  fromName: "", toName: "", note: "", isGallery: false,
};

test("new trees start on Candlelight and only the five historical trees are offered", async () => {
  const { DEFAULT_FLOWER_IMAGE } = await server.ssrLoadModule("@/lib/drafts");
  const { Customize } = await server.ssrLoadModule("/Customize.tsx");
  assert.equal(DEFAULT_FLOWER_IMAGE, "tree-candlelight");
  const panel = artwork => renderToStaticMarkup(createElement(Customize, {
    artwork, background: draft.bgColor, showLinks: false,
  }));
  const html = panel(DEFAULT_FLOWER_IMAGE);
  assert.match(html, /aria-label="Candlelight" aria-pressed="true"/);
  assert.match(html, /Viggo Johansen/);
  for (const picker of [html, panel("tree")]) {
    assert.deepEqual([...picker.matchAll(/<img src="\/christmas\/trees\/(\w+)\.webp"/g)].map(m => m[1]),
      ["candlelight", "vermilion", "silver", "pastel", "ribbon"]);
    assert.doesNotMatch(picker, /1891|1911|1923|1930s|1961|Choose a year/);
    assert.doesNotMatch(picker, /Classic|Orbital tinsel|\/christmas\/tree\.webp/);
  }
  for (const id of ["present", "snow-globe"]) assert.doesNotMatch(panel(id), /Tree style/);
});

test("tree styles survive drafts and App Saves without moving links", async () => {
  const { TREE_ARTWORK } = await server.ssrLoadModule("/artwork.ts");
  const { flowerSelection, flowerUrl, isEmptyDraft } = await server.ssrLoadModule("@/lib/drafts");
  for (const { id, src } of TREE_ARTWORK) {
    assert.ok((await stat("public" + src)).size > 0);
    const styled = { ...draft, flowerImage: id };
    assert.equal(validDraft(styled), true);
    assert.equal(isEmptyDraft({ ...styled, items: [] }), id === "tree-candlelight");
    const payload = arrangementPayload({
      image_url: flowerUrl(id), items: styled.items, paths: [], bg_color: styled.bgColor,
    });
    const saved = readArrangement({ kind: "bouquet", ...payload });
    assert.equal(saved.image_url, src);
    assert.equal(flowerSelection(saved.image_url), id);
    assert.equal(matchesArrangement(styled, saved), true);
    assert.equal(matchesArrangement(draft, saved), false);
  }
});

test("changing just the ornament or wrapping needs another Appstar save", () => {
  const payload = arrangementPayload({
    image_url: "/christmas/tree.webp", items: draft.items, paths: [], bg_color: draft.bgColor,
  });
  const saved = readArrangement({ kind: "bouquet", ...payload });
  assert.equal(validDraft(draft), true);
  assert.equal(matchesArrangement(draft, saved), true);
  assert.equal(matchesArrangement({ ...draft, items: [{ ...link, ornamentId: "moon" }] }, saved), false);
  assert.equal(matchesArrangement({ ...draft, items: [{ ...link, giftWrapIndex: 1 }] }, saved), false);
  assert.equal(decorationSource(saved.items[0], true), "/christmas/present-cranberry.webp");
  assert.equal(decorationSource(saved.items[0], false), "/christmas/ornaments/star.webp");
});

test("Links mode persists independently of wrapping and defaults to Decorations on older trees", () => {
  const artwork = {
    image_url: "/christmas/tree.webp", items: draft.items, paths: [], bg_color: draft.bgColor,
  };
  const save = show_links => readArrangement({
    kind: "bouquet", ...arrangementPayload({ ...artwork, show_links }),
  });
  const links = { ...draft, showLinks: true };
  assert.equal(validDraft(links), true);
  assert.equal(validDraft({ ...draft, showLinks: "false" }), false);
  assert.equal(matchesArrangement(links, save(true)), true);
  assert.equal(matchesArrangement(draft, save(true)), false);
  assert.equal(matchesArrangement(links, save(false)), false);
  assert.equal(matchesArrangement(draft, save(undefined)), true);
  assert.deepEqual(save(true).items, save(false).items);
});

test("Links mode shows cards for both decorations and opens the viewer on the first tap", async () => {
  const { useScene } = await server.ssrLoadModule("/use-scene.tsx");
  const gift = { ...link, id: "gift", ornamentId: "gift-evergreen", label: "Holiday playlist" };
  const items = [gift, link];
  const opened = [];
  function Tree({ viewing }) {
    const scene = useScene({
      items, viewing, artwork: "tree", background: "#350811", showLinks: true,
      preview: item => opened.push(item.id),
    });
    if (viewing) items.forEach(item => scene.activate(item));
    return createElement("div", null, scene.backdrop, viewing ? scene.panels : scene.tools,
      ...items.map(item => createElement("button", { key: item.id, "aria-label": scene.label(item) }, scene.marker(item))));
  }
  for (const viewing of [false, true]) {
    const html = renderToStaticMarkup(createElement(Tree, { viewing }));
    assert.equal(html.match(/class="tree-link-preview /g)?.length, 2);
    assert.doesNotMatch(html, /present-evergreen|ornaments\/star|Unwrap gift|<audio|ornament-hotbar/);
    assert.match(html, viewing ? /Open Holiday playlist/ : /Add link/);
  }
  assert.deepEqual(opened, ["gift", "song"]);
});

test("unknown artwork and ornament names cannot load external resources", () => {
  const image_url = "https://example.org/tracker";
  const items = [{ ...link, ornamentId: image_url }];
  const saved = readArrangement({ kind: "bouquet", data: { image_url, items } });
  assert.equal(saved.image_url, "/christmas/trees/candlelight.webp");
  assert.match(decorationSource(saved.items[0], false), /^\/christmas\/ornaments\/[a-z-]+\.webp$/);
});

test("the painted picker uses all 17 saved slots and the same artwork as shared trees", async () => {
  const { TREE_DECORATIONS, GIFT_WRAPS } = await server.ssrLoadModule("/ornaments.ts");
  const { OrnamentHotbar } = await server.ssrLoadModule("/TreeOrnaments.tsx");
  const picker = renderToStaticMarkup(createElement(OrnamentHotbar, { selected: null }));
  const sources = new Set();
  assert.deepEqual(GIFT_WRAPS.map(gift => gift.id),
    ["gift-classic", "gift-evergreen", "gift-cranberry", "gift-snowflake", "gift-candy-stripe"]);
  for (const { id, label, painting } of TREE_DECORATIONS) {
    const item = { ...link, ornamentId: id };
    const src = decorationSource(item, false);
    assert.ok(picker.includes(`aria-label="${label}"`));
    assert.ok(picker.includes(`Inspired by ${painting}`));
    assert.ok(picker.includes(`src="${src}"`));
    assert.equal(isGift(item, false), id.startsWith("gift-"));
    assert.ok((await stat("public" + src)).size > 0);
    sources.add(src);
  }
  assert.equal(sources.size, 17);
  assert.equal(decorationSource({ ...link, ornamentId: "bell" }, false), "/christmas/ornaments/reindeer.webp");
});

test("the mobile sheet offers every decoration and marks the current wrapping", async () => {
  const { TREE_DECORATIONS } = await server.ssrLoadModule("/ornaments.ts");
  const { OrnamentHotbar } = await server.ssrLoadModule("/TreeOrnaments.tsx");
  const picker = renderToStaticMarkup(createElement(OrnamentHotbar, {
    selected: "gift-classic", restyling: true, onSelect: () => {},
  }));
  assert.match(picker, /aria-label="Generate ornament" title="Generate ornament with Appstar"/);
  assert.match(picker, /aria-label="All decorations" aria-haspopup="dialog"/);
  const sheet = picker.match(/<dialog[\s\S]*?<\/dialog>/)?.[0];
  assert.ok(sheet);
  assert.match(sheet, /Change decoration/);
  assert.match(sheet, /aria-label="Floral gift" aria-pressed="true"/);
  assert.equal(sheet.match(/aria-pressed="true"/g)?.length, 1);
  const choices = [...sheet.matchAll(/aria-label="([^"]+)" aria-pressed=/g)].map(match => match[1]);
  assert.deepEqual(choices.sort(), TREE_DECORATIONS.map(item => item.label).sort());
});

test("title editing is part of the share header", async () => {
  const { BouquetShareHeader } = await server.ssrLoadModule("@/components/BouquetDelivery");
  const html = renderToStaticMarkup(createElement(BouquetShareHeader, {
    artwork: {}, title: "Merry Linkmas", editor: { value: "My tree", onChange() {} },
  }));
  assert.match(html, /Title \(optional\)/);
  assert.match(html, /value="My tree"/);
});

test("opening the second link on a narrow phone keeps the third gift reachable", async () => {
  const { previewPosition } = await server.ssrLoadModule("/PreviewClose.tsx");
  const area = { left: 8, top: 52, right: 312, bottom: 334 };
  const card = { width: 272, height: 80 };
  const nextGift = { left: 206, right: 234, top: 283, bottom: 311 };
  const position = previewPosition({ x: 100, y: 297 }, area, card, [nextGift]);
  assert.ok(position.x >= area.left && position.x + card.width <= area.right);
  assert.ok(position.y >= area.top && position.y + card.height < nextGift.top);
  assert.deepEqual(previewPosition({ x: 160, y: 164 }, area, card, []), { x: 24, y: 124 });
  assert.equal(previewPosition({ x: 160, y: 164 }, area, card, [area]), undefined);
});

test("mixed trees preserve the chosen wrapping and ornament artwork", () => {
  const gift = { ...link, id: "surprise", ornamentId: "gift-evergreen", giftWrapIndex: 0 };
  const { items } = readArrangement({ kind: "bouquet", data: { items: [gift, link] } });
  assert.equal(isGift(items[0], false), true);
  assert.equal(isGift(items[1], false), false);
  assert.equal(isGift(items[1], true), true);
  assert.equal(decorationSource(items[0], true), "/christmas/present-evergreen.webp");
  assert.equal(decorationSource(items[0], false), "/christmas/present-evergreen.webp");
  assert.equal(decorationSource(items[1], false), "/christmas/ornaments/star.webp");
});

test("the first tap replaces a gift with its link card, never another decoration", async () => {
  const { useScene } = await server.ssrLoadModule("/use-scene.tsx");
  function FirstTap({ gift, artwork }) {
    const [tapped, setTapped] = useState(false);
    const scene = useScene({
      items: [gift], viewing: true, artwork, background: "#350811", blocked: true,
      preview: () => assert.fail("first tap opened the media viewer"),
    });
    if (!tapped) {
      assert.equal(scene.label(gift), "Unwrap gift 1");
      setTapped(true);
      scene.activate(gift);
    }
    return scene.marker(gift);
  }
  const gift = { ...link, ornamentId: "gift-evergreen" };
  for (const [item, artwork] of [[gift, "tree"], [link, "present"]]) {
    const html = renderToStaticMarkup(createElement(FirstTap, { gift: item, artwork }));
    assert.match(html, /data-expanded="true"/);
    assert.match(html, /example\.org/);
    assert.doesNotMatch(html, /<img|<iframe/);
  }
  const missing = renderToStaticMarkup(createElement(FirstTap, {
    gift: { ...gift, mediaId: "" }, artwork: "tree",
  }));
  assert.match(missing, /Link unavailable/);
  assert.doesNotMatch(missing, /<img|<iframe/);
});

test("Spotify opens with an empty, focused field and local suggestions for guests and signed-in editors", async () => {
  const { AddLinkDrawer } = await server.ssrLoadModule("@/components/AddLinkDrawer");
  for (const viewerId of [null, 12]) {
    const html = renderToStaticMarkup(createElement(AddLinkDrawer, {
      player: { functions: {} }, viewerId, isLink: () => false,
    }));
    assert.match(html, /<input [^>]*autoFocus=""[^>]*value=""/i);
    assert.doesNotMatch(html, /Clear search|Search on Spotify|Searching…|Enter 2 to 100 characters/);
    assert.match(html, /aria-label="Search Spotify" aria-pressed="true"/);
    assert.ok(html.indexOf("Search Spotify") < html.indexOf("Search YouTube"));
    assert.match(html, /Wham!/);
  }
});

test("a revealed song shows its saved title and destination before artwork loads", async () => {
  const { TreeLinkPreview } = await server.ssrLoadModule("/TreeLinkPreview.tsx");
  const { getMediaUrl } = await server.ssrLoadModule("/links.ts");
  const song = { ...link, type: "spotify", mediaId: "track/2FRnf9qhLbvw8fu4IBXx78",
    ornamentId: "gift-classic", label: "Last Christmas · Wham!" };
  const { items } = readArrangement({ kind: "bouquet", data: { items: [song] } });
  const html = renderToStaticMarkup(createElement(TreeLinkPreview, {
    player: null, item: items[0], url: getMediaUrl(items[0]), expanded: true,
  }));
  assert.match(html, /Last Christmas · Wham!/);
  assert.match(html, /open\.spotify\.com/);
  assert.doesNotMatch(html, /iframe|present\.webp/);
});

test("the final reveal lights the tree and shows its note in previews and shared trees", async () => {
  const { useScene } = await server.ssrLoadModule("/use-scene.tsx");
  const gift = { ...link, id: "gift", ornamentId: "gift-classic" };
  function Recipient({ recipientPreview, taps, showLinks }) {
    const [count, setCount] = useState(0);
    const scene = useScene({
      items: [gift, link], viewing: true, artwork: "tree", background: "#350811",
      note: "For Mia", recipientPreview, showLinks, blocked: true,
    });
    if (count < taps) {
      setCount(count + 1);
      scene.activate(count === 0 ? gift : link);
    }
    return createElement("div", { "aria-label": scene.label(gift) }, scene.backdrop, scene.footer);
  }
  for (const recipientPreview of [undefined, { backLabel: "Back to sharing", close: () => {} }]) {
    const render = taps => renderToStaticMarkup(createElement(Recipient, { taps, recipientPreview }));
    assert.match(render(0), /Unwrap gift 1/);
    assert.doesNotMatch(render(0), /For Mia|tree-light/);
    assert.doesNotMatch(render(1), /For Mia|tree-light/);
    const complete = render(2);
    assert.match(complete, /For Mia/);
    assert.match(complete, /tree-light/);
    assert.doesNotMatch(complete, /Make your own tree/);
    if (recipientPreview) assert.match(complete, /Back to sharing/);
    else assert.doesNotMatch(complete, /Recipient preview|Back to sharing/);
  }
  const links = renderToStaticMarkup(createElement(Recipient, { showLinks: true }));
  assert.match(links, /For Mia/);
  assert.doesNotMatch(links, /tree-light/);
});

test("ornaments show a link badge only in the editor", async () => {
  const { useScene } = await server.ssrLoadModule("/use-scene.tsx");
  const ornament = { ...link, ornamentId: "gingerbread" };
  function Marker({ viewing, recipientPreview }) {
    return useScene({
      items: [ornament], artwork: "tree", background: "#350811", viewing, recipientPreview,
    }).marker(ornament);
  }
  assert.match(renderToStaticMarkup(createElement(Marker, { viewing: false })), /lucide-link-2/);
  for (const recipientPreview of [undefined, { backLabel: "Back to editing", close: () => {} }]) {
    const html = renderToStaticMarkup(createElement(Marker, { viewing: true, recipientPreview }));
    assert.match(html, /gingerbread\.webp/);
    assert.doesNotMatch(html, /<svg/);
  }
});

test("recipient views preload one effect per decoration style on the tree", async () => {
  const { useScene } = await server.ssrLoadModule("/use-scene.tsx");
  const gift = { ...link, id: "gift", ornamentId: "gift-classic" };
  function Panels(props) {
    return useScene({ items: [link, gift], artwork: "tree", background: "#350811", viewing: true, ...props }).panels;
  }
  function clips(props) {
    const html = renderToStaticMarkup(createElement(Panels, props));
    assert.doesNotMatch(html, /<button|autoplay|controls|loop/i);
    return [...html.matchAll(/<audio [^>]*src="([^"]+)"/g)].map(match => match[1]);
  }
  assert.deepEqual(clips({ viewing: false }), []);
  assert.deepEqual(clips({ showLinks: true }), []);
  assert.deepEqual(clips({ items: [] }), []);
  assert.deepEqual(clips({ artwork: "present" }), ["/christmas/unwrap.mp3"]);
  assert.deepEqual(clips({ items: [link] }), ["/christmas/sounds/star.mp3"]);
  for (const recipientPreview of [undefined, { backLabel: "Back to editing", close: () => {} }]) {
    const items = [link, gift, { ...link, id: "another-star" }];
    assert.deepEqual(clips({ items, recipientPreview }), ["/christmas/sounds/star.mp3", "/christmas/unwrap.mp3"]);
  }
});

test("every ornament has a matching local sound, including legacy and fallback artwork", async () => {
  const { TREE_ORNAMENTS, GIFT_WRAPS, revealSound } = await server.ssrLoadModule("/ornaments.ts");
  for (const { id } of GIFT_WRAPS) {
    assert.equal(revealSound({ ...link, ornamentId: id }, false), "/christmas/unwrap.mp3");
  }
  assert.ok((await stat("public/christmas/unwrap.mp3")).size > 0);
  for (const id of [...TREE_ORNAMENTS.map(item => item.id), "bell", undefined, "../../unknown"]) {
    const item = { ...link, ornamentId: id };
    const clip = revealSound(item, false);
    assert.equal(clip, decorationSource(item, false).replace("/ornaments/", "/sounds/").replace(".webp", ".mp3"));
    assert.ok((await stat("public" + clip)).size > 0);
  }
});

test("painted glass survives a shared save without storing a prompt, code or remote image", async () => {
  const { glassId, glassImage } = await server.ssrLoadModule("/paintedGlass.ts");
  const { revealSound } = await server.ssrLoadModule("/ornaments.ts");
  const { ornament } = await server.ssrLoadModule("/appstar.scopes.ts");
  const star = { shape: "star", color: "gold", x: 50, y: 50, w: 70, h: 70, angle: 0 };
  const design = ornament.output.parse({ glass: "ruby", back: [], middle: [star], front: [] });
  const ornamentId = glassId(design);
  const payload = arrangementPayload({ items: [{ ...link, ornamentId }], paths: [], image_url: "/christmas/tree.webp" });
  const saved = readArrangement({ kind: "bouquet", ...JSON.parse(JSON.stringify(payload)) });
  const item = saved.items[0];
  assert.equal(item.ornamentId, ornamentId);
  assert.equal(validDraft({ ...draft, items: [item] }), true);
  assert.equal(isGift(item, false), false);
  assert.equal(revealSound(item, false), "/christmas/sounds/bauble.mp3");
  assert.match(ornamentId, /^glass1:[A-Za-z0-9+/=]+$/);
  assert.match(decorationSource(item, false), /^data:image\/svg\+xml/);
  assert.equal(decorationSource(item, false), glassImage(ornamentId));
  assert.match(decodeURIComponent(glassImage(ornamentId)), /#ffcf5d/);
  assert.throws(() => glassId({ ...design, middle: [] }));
  for (const invalid of ["glass1:javascript:alert(1)", "glass1:" + "A".repeat(300), "glass1:" + btoa("invalid!"), "glass1:/w=="]) {
    assert.equal(glassImage(invalid), undefined);
    assert.match(decorationSource({ ...item, ornamentId: invalid }, false), /^\/christmas\/ornaments\/[a-z-]+\.webp$/);
  }
});
