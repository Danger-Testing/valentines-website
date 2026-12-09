import assert from "node:assert/strict";
import sharp from "sharp";
import { setTimeout as delay } from "node:timers/promises";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const player = process.env.BOUQUET_PLAYER_ORIGIN || "http://127.0.0.1:4342";
const origin = process.env.BOUQUET_APP_ORIGIN || "http://localhost:4362";
const mail = process.env.MAILPIT_ORIGIN || "http://127.0.0.1:51325";
const root = player + "/apps/link-bouquet-6a8990710eca";
if (new URL(player).hostname === "dangertesting.com") throw new Error("Use a disposable test listing.");
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
const owner = await browser.newContext();
const guest = await browser.newContext();
const standalone = await browser.newContext();
const seen = [];
const grants = [];
const evidence = {};
for (const ctx of [owner, guest, standalone]) {
  ctx.on("request", (req) => {
    const url = new URL(req.url());
    seen.push(url.origin + url.pathname + url.search);
  });
}
const name = "Bouquet " + Date.now();
async function enter(page, url) {
  if (page.url() === url) await page.reload();
  else await page.goto(url);
  const frame = page.frameLocator('iframe[title="Link Bouquet"]');
  return frame;
}
async function signIn(context) {
  const email = process.env.BOUQUET_TEST_EMAIL || "sam@example.test";
  const request = context.request;
  const headers = { origin: player };
  const sent = await request.post(player + "/api/account/code", { data: { email }, headers });
  assert.equal(sent.status(), 202, "request local verification code");
  for (let attempt = 0; attempt < 30; attempt++) {
    const { messages } = await (await fetch(mail + "/api/v1/search?query=" + encodeURIComponent("to:" + email))).json();
    if (messages?.length) {
      const msg = await (await fetch(mail + "/api/v1/message/" + messages[0].ID)).json();
      const code = msg.Text.match(/\b\d{6}\b/)?.[0];
      if (code) {
        const res = await request.post(player + "/api/account", { data: { email, code }, headers });
        if (res.ok()) return;
      }
    }
    await delay(400);
  }
  throw new Error("Could not establish the test account session.");
}
async function createBouquet(frame, name, preview = false) {
  await frame.getByText("Add your first link", { exact: true }).click();
  const field = frame.getByRole("dialog").locator('input');
  await field.fill("https://example.org/roses");
  await field.press("Enter");
  await frame.getByRole("button", { name: "Save and share your bouquet" }).click();
  await frame.getByRole("textbox", { name: "From", exact: true }).fill(name);
  await frame.getByRole("textbox", { name: "To", exact: true }).fill("Sam");
  await frame.getByLabel("Personal note").fill("A note from the staging smoke test.");
  if (preview) await frame.getByLabel("Show artwork in link previews", { exact: false }).check();
  await frame.getByRole("button", { name: "Save & Share ⚘", exact: true }).click();
  return frame.getByLabel("Bouquet share link").inputValue();
}
function readShare(url) {
  const grant = new URLSearchParams(url.hash.slice(1)).get("grant");
  assert(grant && !url.search.includes(grant), "unlisted grant belongs in the URL fragment");
  grants.push(grant);
  return url;
}
let stage = "open editor";
const page = await owner.newPage();
const reader = await guest.newPage();
try {
  const frame = await enter(page, root);
  const shared = await createBouquet(frame, name);
  const parsed = readShare(new URL(shared));
  assert.equal(parsed.origin, player);
  const direct = await guest.request.get(shared);
  assert(!direct.headers()["location"]);
  assert(!(await direct.text()).includes('property="og:title" content="' + name));
  const recipient = await enter(reader, shared);
  await recipient.getByText("A note from the staging smoke test.", { exact: true }).waitFor();
  await recipient.getByText("Bouquet actions", { exact: true }).click();
  await recipient.getByRole("button", { name: "Send thanks" }).click();
  await recipient.getByText("Thanks sent.", { exact: true }).waitFor();
  stage = "recover guest save";
  await enter(page, shared);
  await frame.getByText("My bouquet", { exact: true }).waitFor();
  stage = "explicitly claim and publish";
  await signIn(owner);
  await enter(page, shared);
  const account = await (await owner.request.get(player + "/api/account")).json();
  if (!account.user.handle || /^user_[a-f0-9]{20}$/.test(account.user.handle)) {
    await page.getByRole("textbox", { name: "Profile handle" }).fill("bouquet_pilot_" + Date.now().toString(36));
    await page.getByRole("button", { name: "Save handle" }).click();
    await page.getByRole("button", { name: "Save handle" }).waitFor({ state: "hidden" });
  }
  await frame.getByText("My bouquet", { exact: true }).click();
  await frame.getByRole("button", { name: "Save to my account" }).click();
  await frame.getByText("Saved to your Danger account.", { exact: true }).waitFor();
  stage = "restore pending gallery publication";
  await frame.getByRole("button", { name: "Publish to gallery" }).click();
  await enter(page, shared);
  await frame.getByRole("button", { name: "Publish bouquet", exact: true }).click();
  stage = "publish discussion receipt";
  await frame.getByRole("button", { name: "Claim and publish bouquet" }).click();
  const published = await frame.getByLabel("Bouquet share link").inputValue();
  assert(published !== shared && !new URL(published).hash, "published link omits the private grant");
  assert((await frame.getByRole("link", { name: "Preview", exact: true }).getAttribute("href")) === published,
    "published preview uses the new canonical link");
  await enter(page, published);
  await frame.getByText("My bouquet", { exact: true }).click();
  stage = "feature a published save";
  await frame.getByRole("button", { name: "Show on my profile" }).click();
  await frame.getByText("Added to profile.", { exact: true }).waitFor();
  stage = "public Danger profile";
  const { user } = await (await owner.request.get(player + "/api/account")).json();
  const profile = await guest.newPage();
  const profileUrl = player + "/@" + user.handle + "/saves";
  await profile.goto(profileUrl);
  const featured = profile.getByRole("link", { name: new RegExp(name) });
  await featured.waitFor();
  assert(new URL(await featured.getAttribute("href"), player).href === published);
  stage = "public artwork and gallery";
  const publicCard = await (await guest.request.get(published)).text();
  assert(publicCard.includes('property="og:title" content="' + name));
  const image = publicCard.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  assert(image);
  const publicArtwork = await guest.request.get(image);
  assert.match(publicArtwork.headers()["content-type"], /^image\//);
  const metadata = await sharp(await publicArtwork.body()).metadata();
  assert(metadata.width === 800 && metadata.height === 800);
  evidence.publicArtwork = { width: metadata.width, height: metadata.height, format: metadata.format };
  await reader.goto(origin + "/gallery/");
  const tiles = reader.getByRole("link", { name: /Open bouquet/ });
  await tiles.first().waitFor();
  const publishedTile = reader.getByRole("link", { name: "Open bouquet " + new URL(published).searchParams.get("s"), exact: true });
  async function loadRemainingGallery() {
    const more = reader.getByRole("button", { name: "Load more" });
    while (await more.isVisible()) {
      const current = await tiles.count();
      await more.click();
      await reader.waitForFunction((n) => document.querySelectorAll('a[aria-label^="Open bouquet"]').length > n, current);
    }
  }
  if (process.env.BOUQUET_PAGINATED === "1") {
    const before = await tiles.count();
    let fail = true;
    await reader.route("**/saves", async (route) => {
      if (fail && route.request().postDataJSON()?.operation === "listPublic") {
        fail = false;
        return route.abort("failed");
      }
      return route.continue();
    });
    await reader.getByRole("button", { name: "Load more" }).click();
    await reader.getByText("More bouquets couldn’t be loaded. Try again below.").waitFor();
    await reader.getByRole("button", { name: "Load more" }).click();
    await reader.waitForFunction((n) => document.querySelectorAll('a[aria-label^="Open bouquet"]').length > n, before);
    const total = await tiles.count();
    assert.equal(new Set(await tiles.evaluateAll((links) => links.map((link) => link.href))).size, total);
    evidence.gallery = { beforeRetry: before, afterRetry: total };
  }
  await loadRemainingGallery();
  assert.equal(await publishedTile.count(), 1);
  await publishedTile.focus();
  await publishedTile.press("Enter");
  await reader.getByText("Bouquet actions", { exact: true }).waitFor();
  stage = "withdraw publication";
  await frame.getByRole("button", { name: "Make private" }).click();
  await frame.getByText("Bouquet is private.", { exact: true }).waitFor();
  assert(!(await (await guest.request.get(published)).text()).includes('property="og:title" content="' + name));
  const withdrawn = await guest.request.get(image);
  assert(!withdrawn.ok(), "withdrawn artwork must be unavailable");
  evidence.withdrawnArtworkStatus = withdrawn.status();
  const profileData = await (await guest.request.get(player + "/api/v1/users/" + user.id + "/app-saves")).json();
  evidence.withdrawnProfileCards = profileData.data.filter((card) => card.title.startsWith(name)).length;
  assert.equal(evidence.withdrawnProfileCards, 0);
  await reader.goto(origin + "/gallery/");
  await tiles.first().waitFor();
  await loadRemainingGallery();
  evidence.withdrawnGalleryTiles = await publishedTile.count();
  assert.equal(evidence.withdrawnGalleryTiles, 0);
  stage = "standalone artwork, device recovery, and explicit claim";
  const directPage = await standalone.newPage();
  await directPage.goto(origin);
  const localName = name + " standalone";
  const localLink = await createBouquet(directPage, localName, true);
  await standalone.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
  await directPage.getByRole("button", { name: "Copy", exact: true }).click();
  await directPage.getByRole("button", { name: "Copied", exact: true }).waitFor();
  assert((await directPage.evaluate(() => navigator.clipboard.readText())) === localLink, "clipboard retains the share fragment");
  assert((await directPage.getByRole("link", { name: "Preview", exact: true }).getAttribute("href")) === localLink,
    "preview retains the share fragment");
  const openedPreview = standalone.waitForEvent("page");
  await directPage.getByRole("link", { name: "Preview", exact: true }).click();
  const previewPage = await openedPreview;
  await previewPage.frameLocator('iframe[title="Link Bouquet"]').getByText("A note from the staging smoke test.", { exact: true }).waitFor();
  await previewPage.close();
  const optedInUrl = readShare(new URL(localLink));
  assert(optedInUrl.searchParams.get("s").includes(".p-"), "opted-in art has a preview-only reference");
  const directReader = await guest.newPage();
  const standaloneUrl = new URL(origin);
  standaloneUrl.searchParams.set("s", optedInUrl.searchParams.get("s"));
  await directReader.goto(standaloneUrl.href);
  await directReader.getByRole("heading", { name: "Your bouquet couldn’t be opened" }).waitFor();
  standaloneUrl.hash = optedInUrl.hash;
  await directReader.goto(standaloneUrl.href);
  await directReader.reload();
  await directReader.getByText("A note from the staging smoke test.", { exact: true }).waitFor();
  await directReader.getByText("Bouquet actions", { exact: true }).waitFor();
  const optedIn = await (await guest.request.get(localLink)).text();
  assert(optedIn.includes('property="og:title" content="' + localName));
  const artwork = optedIn.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
  assert(artwork);
  assert.match((await guest.request.get(artwork)).headers()["content-type"], /^image\//);
  await directPage.goto(origin);
  await directPage.getByRole("button", { name: "Resume draft" }).click();
  await directPage.getByText("My bouquets", { exact: true }).click();
  await directPage.getByRole("link", { name: new RegExp(localName) }).click();
  await directPage.getByText("My bouquet", { exact: true }).click();
  stage = "standalone consent and explicit claim";
  await signIn(standalone);
  const popup = standalone.waitForEvent("page");
  await directPage.getByRole("button", { name: "Sign in to keep this bouquet" }).click();
  await (await popup).getByRole("button", { name: "Connect", exact: true }).click();
  await directPage.locator("button").filter({ hasText: "Save to my account" }).waitFor({ state: "attached" });
  if (!(await directPage.getByText("My bouquet", { exact: true }).evaluate((summary) => summary.parentElement.open))) {
    await directPage.getByText("My bouquet", { exact: true }).click();
  }
  await directPage.getByRole("button", { name: "Save to my account" }).click();
  await directPage.getByText("Saved to your Danger account.", { exact: true }).waitFor();
  stage = "standalone first-party sharing";
  const windowOpened = standalone.waitForEvent("page");
  await directPage.getByRole("button", { name: "Manage sharing" }).click();
  const settings = await windowOpened;
  assert.equal(new URL(settings.url()).origin, player);
  await settings.getByLabel("Who can open this save?").selectOption("public");
  await settings.getByRole("button", { name: "Save sharing" }).click();
  await settings.getByText("Sharing settings saved.", { exact: true }).waitFor();
  await settings.getByRole("button", { name: "Done" }).click();
  // Public visibility alone leaves gallery publication as a separate user action.
  await directPage.getByRole("button", { name: "Publish to gallery" }).waitFor();
  await directPage.getByRole("button", { name: "Make private" }).click();
  await directPage.getByText("Bouquet is private.", { exact: true }).waitFor();
  assert(!(await guest.request.get(artwork)).ok());
  stage = "legacy creator proof";
  await directPage.evaluate(() => {
    const slug = "lilium-alba-576f18824476444ff24bae34d68eafc7";
    // Reproduce the original app's local creator receipt on a synthetic fixture.
    localStorage.setItem("linkbouquet:owner:" + slug, JSON.stringify({
      slug, secret: "10000000-0000-4000-8000-000000000001"
    }));
  });
  await directPage.goto(origin);
  await directPage.getByRole("button", { name: "Resume draft" }).click();
  await directPage.getByText("My bouquets", { exact: true }).click();
  await directPage.getByRole("button", { name: "Claim lilium-alba-" }).click();
  await directPage.getByRole("link", { name: "Earlier + Bouquet's Link Bouquet" }).waitFor();
  stage = "legacy direct and Danger links";
  const legacy = await guest.request.get(origin + "/?b=fixture-bouquet-public");
  assert(new URL(legacy.url()).searchParams.get("s") === "fixture-bouquet-public");
  assert((await legacy.text()).includes("Ari + Nina"));
  const oldRecipient = await enter(reader, origin + "/?b=fixture-bouquet-unlisted");
  await oldRecipient.getByText("An unlisted note.", { exact: true }).waitFor();
  await oldRecipient.getByText("Bouquet actions", { exact: true }).click();
  assert.equal(await oldRecipient.getByRole("button", { name: "Claim this bouquet" }).count(), 0);
  if (process.env.BOUQUET_LIVE_MEDIA === "1") {
    stage = "live media search and selection";
    const media = await enter(reader, root);
    await media.getByText("Add your first link", { exact: true }).click();
    await media.getByRole("button", { name: "Search Letterboxd" }).click();
    const response = reader.waitForResponse((response) =>
      new URL(response.url()).pathname === "/api/search" && new URL(response.url()).searchParams.get("q") === "flower");
    await media.getByRole("textbox", { name: "Search or paste a link" }).fill("flower");
    const result = await response;
    assert(result.ok());
    const { results } = await result.json();
    assert(results.length > 0);
    await media.getByRole("button", { name: results[0].title, exact: false }).first().click();
    await media.getByRole("button", { name: "Save and share your bouquet" }).waitFor();
  }
  assert(!seen.some((url) => /supabase|upstash|\/api\/bouquets\/publish/.test(url)), "storage traffic uses App Saves");
  assert(grants.every((grant) => seen.every((request) => !request.includes(grant))), "HTTP URLs must omit save access grants");
  console.log(JSON.stringify({ ...evidence, fragmentGrantsChecked: grants.length,
    browserRequestsChecked: seen.length, requestsContainingGrants: 0, externalStorageRequests: 0 }));
  console.log("Passed embedded and standalone guest saves, claims, gallery publication, profile, share artwork, withdrawal, and legacy links.");
} catch (error) {
  console.error("Failed at " + stage);
  // Browser errors can include the navigation URL and its grant. Keep diagnostics local to the failed step.
  const reason = error instanceof Error ? error.message.split("\n")[0] : "Unable to complete step";
  throw new Error(reason.replace(/https?:\/\/[^\s]+/g, "[URL]").replace(/(?:grant|access_token)=[^\s&]+/gi, "[grant]"));
} finally {
  await browser.close();
}
