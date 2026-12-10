import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const playerUrl = new URL(process.argv[2]);
const version = playerUrl.searchParams.get("v");
assert.match(version, /^[a-z2-7]{52}$/);
const standalone = new URL(process.argv[3]);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  for (const [mode, url] of [["player", playerUrl], ["standalone", standalone]]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const editor = mode === "player" ? page.frameLocator("iframe").first() : page;
    const retired = [];
    page.on("request", (req) => {
      if (/^\/api\/(og|letterboxd|search)$/.test(new URL(req.url()).pathname)) retired.push(req.url());
    });
    const connected = page.waitForResponse(r => r.url().endsWith("/state") && r.request().method() === "POST" && r.ok());
    await page.goto(url.href);
    const state = await (await connected).json();
    assert.equal(state.viewer, null);
    assert.equal(state.previewVersion, version);

    const uncached = new URL("https://vite.dev/guide/");
    uncached.searchParams.set("bouquet-preview", randomUUID());
    for (const [address, cold] of [["https://1001.digital/", false], [uncached.href, true]]) {
      const match = r => r.request().method() === "POST" && r.url().endsWith("/link-preview") &&
        r.request().postDataJSON().url === address;
      if (cold) await editor.getByRole("button", { name: "Add a link to your bouquet", exact: true }).click();
      else await editor.getByText("Add your first link", { exact: true }).click();
      const input = editor.getByRole("textbox", { name: "Search or paste a link" });
      await input.fill(address);
      const first = page.waitForResponse(match);
      const completed = page.waitForResponse(async r => match(r) && r.ok() && !!(await r.json()).preview, { timeout: 45000 });
      await input.press("Enter");
      const [initial, final] = await Promise.all([first, completed]);
      assert.equal(initial.status(), 200);
      assert.equal(!!(await initial.json()).pending, cold);
      const { preview } = await final.json();
      const image = editor.getByRole("img", { name: preview.title, exact: true });
      await image.waitFor();
      assert.equal(await image.getAttribute("src"), preview.thumbnailUrl);
      const width = await image.evaluate(async el => { await el.decode(); return el.naturalWidth; });
      assert.ok(width > 0);
      console.log(mode, cold ? "new import" : "cached", preview.title, width + "px");
    }
    assert.deepEqual(retired, []);
    await context.close();
  }
} finally {
  await browser.close();
}
