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
        if (!url.pathname.endsWith("/use-appstar-player.ts")) return route.continue();
        return route.fulfill({ contentType: "application/javascript", body: `
          export function signInForBouquet() {}
          export function useAppstarPlayer() {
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
      // The image scales in and can swing. Measure the stationary hit target.
      const canvas = page.locator(".bouquet-canvas");
      const marker = canvas.locator("[role=button]");
      const start = await marker.boundingBox();
      const change = button("Change link for example.org");
      const input = page.getByRole("textbox", { name: "Search or paste a link" });
      await change.tap();
      assert.equal(await input.inputValue(), "https://example.org/");
      assert.equal(await input.evaluate(el => el.selectionEnd - el.selectionStart), "https://example.org/".length);
      await input.fill("https://example.com/new");
      await button("Save link").tap();
      await button("Change link for example.com").waitFor();
      assert.equal(await marker.count(), 1);
      assert.deepEqual(await marker.boundingBox(), start);
      assert.match(await gift.getAttribute("src"), /present.webp/);
      await button("Undo last edit").tap();
      await change.tap();
      assert.equal(await input.inputValue(), "https://example.org/");
      await button("Close").tap();
      // Dropping from the tray starts a new link even while the gift is selected.
      await button("Golden star").dragTo(canvas);
      await input.waitFor();
      assert.equal(await input.inputValue(), "");
      assert.match(await page.locator(".link-search-title").innerText(), /Golden star/);
      await button("Close").tap();
      const x = start.x + start.width / 2;
      const y = start.y + start.height / 2;
      for (let i = 0; i <= 10; i++) {
        await touch.send("Input.dispatchTouchEvent", {
          type: i ? "touchMove" : "touchStart", touchPoints: [{ x: x + i * 3, y: y + i * 4 }],
        });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      const moved = await marker.boundingBox();
      assert.ok(Math.abs(moved.x - start.x - 30) < 1 && Math.abs(moved.y - start.y - 40) < 1);
      await button("Undo last edit").tap();
      assert.deepEqual(await marker.boundingBox(), start);
      await page.reload();
      await gift.waitFor();
      await page.touchscreen.tap(x + 19, y);
      await button("Remove item").tap();
      assert.equal(await gift.count(), 0);

      // In short landscape layouts the tray is beside the tree, along the swipe axis.
      const star = button("Golden star");
      await star.scrollIntoViewIfNeeded();
      const slot = await star.boundingBox();
      const tree = await canvas.boundingBox();
      const target = { x: tree.x + tree.width * .47, y: tree.y + tree.height * .35 };
      for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        await touch.send("Input.dispatchTouchEvent", {
          type: i ? "touchMove" : "touchStart",
          touchPoints: [{
            x: (slot.x + slot.width / 2) * (1 - t) + target.x * t,
            y: (slot.y + slot.height / 2) * (1 - t) + target.y * t,
          }],
        });
      }
      await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await page.getByRole("textbox", { name: "Search or paste a link" }).fill("https://example.org/star");
      await button("Add link").tap();
      await button("Done").tap();
      const placed = await marker.boundingBox();
      assert.ok(Math.abs(placed.x + placed.width / 2 - target.x) < 2);
      assert.ok(Math.abs(placed.y + placed.height / 2 - target.y) < 2);

      await canvas.evaluate(element => {
        const clipboardData = new DataTransfer();
        clipboardData.setData("text/plain", "https://example.org/pasted");
        element.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
      });
      await button("Done").waitFor();
      assert.equal(await gift.count(), 2);
      assert.match(await gift.last().getAttribute("src"), /ornaments/);
      await button("Undo last edit").tap();
      assert.equal(await gift.count(), 1);
      assert.equal(await button("Generate ornament").count(), 0);
      const tray = await page.locator(".ornament-carousel").boundingBox();
      const grid = await button("All decorations").boundingBox();
      assert.ok(Math.abs(tray.x + tray.width - grid.x - grid.width) < 1);

      // Exercise the SDK's real isolated worker without making a paid request.
      if (width === 390) {
        const images = await page.evaluate(async () => {
          const { startPainter } = await import("/generateGlass.ts");
          const { glassImage } = await import("/paintedGlass.ts");
          const painter = startPainter({
            auth: { current: { id: 123 }, subscribe: () => () => {} },
            player: {
              supportsBehaviors: true,
              async promptBehavior({ kind, version, contract, baseBehaviorId, prompt }) {
                if (prompt === "cancel") return null;
                const star = { shape: "star", color: "gold", x: 50, y: 50, w: 70, h: 70, angle: 0 };
                const design = { glass: baseBehaviorId ? "evergreen" : "ruby", back: [], middle: [star], front: [] };
                return { id: "test", title: "Star", kind, version, ...contract, samples: [{ size: 100 }],
                  source: "() => (" + JSON.stringify(design) + ")" };
              },
            },
          });
          try {
            const first = await painter.paint("gold star", false);
            const cancelled = await painter.paint("cancel", true);
            const second = await painter.paint("green glass", true);
            return [decodeURIComponent(glassImage(first)), cancelled, decodeURIComponent(glassImage(second))];
          } finally {
            painter.close();
          }
        });
        assert.match(images[0], /#a20e20/);
        assert.equal(images[1], null);
        assert.match(images[2], /#07563d/);
      }
      await page.close();
      console.log(`Touch editing passed at ${width} × ${height}`);
    }
  } finally {
    await browser.close();
  }
} finally {
  await server.close();
}
