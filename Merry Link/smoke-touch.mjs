import assert from "node:assert/strict";
import { createServer } from "vite";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
await server.listen();
try {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const [width, height] of [[320, 390], [390, 760], [844, 306]]) {
      const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true });
      // Exercise local draft recovery without creating a remote save.
      await page.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.hostname !== "127.0.0.1") return route.abort();
        if (!url.pathname.endsWith("/use-danger-player.ts")) return route.continue();
        return route.fulfill({ contentType: "application/javascript", body: `
          export function signInForBouquet() {}
          export function useDangerPlayer() {
            return { phase: "ready", client: null, viewerId: null, viewerName: "", savedStateId: null };
          }
        ` });
      });
      await page.goto(server.resolvedUrls.local[0]);
      const button = name => page.getByRole("button", { name, exact: true });
      await button("All decorations").tap();
      await page.locator("dialog").getByRole("button", { name: "Floral gift" }).tap();
      await page.getByRole("textbox", { name: "Search or paste a link" }).fill("https://example.org");
      await button("Add link").tap();
      await page.getByText("Saved on this device only").waitFor();
      assert.equal(await page.getByRole("alert").count(), 0);
      assert.ok(await button("Share").isDisabled());

      // Native touch events reproduce implicit pointer capture on the nested image.
      const touch = await page.context().newCDPSession(page);
      const gift = page.locator(".tree-decoration");
      const start = await gift.boundingBox();
      const x = start.x + start.width / 2;
      const y = start.y + start.height / 2;
      for (let i = 0; i <= 10; i++) {
        await touch.send("Input.dispatchTouchEvent", {
          type: i ? "touchMove" : "touchStart", touchPoints: [{ x: x + i * 3, y: y + i * 4 }],
        });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      const moved = await gift.boundingBox();
      assert.ok(Math.abs(moved.x - start.x - 30) < 1 && Math.abs(moved.y - start.y - 40) < 1);
      await button("Undo last edit").tap();
      assert.deepEqual(await gift.boundingBox(), start);
      await page.reload();
      await gift.waitFor();
      await page.touchscreen.tap(x + 19, y);
      await button("Remove item").tap();
      assert.equal(await gift.count(), 0);
      await page.close();
      console.log(`Touch editing passed at ${width} × ${height}`);
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
