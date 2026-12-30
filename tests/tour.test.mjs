import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

async function open(t, width, locale) {
  const dir = mkdtempSync(join(tmpdir(), "pixel-tour-"));
  const file = join(dir, "tour.html");
  const browser = await chromium.launch();
  const unexpected = [];
  t.after(async () => {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
    assert.deepEqual(unexpected, []);
  });
  execFileSync(process.execPath, ["tools/tour/build.mjs", file]);
  const page = await browser.newPage({
    offline: true,
    locale,
    viewport: { width, height: 740 },
  });
  const url = pathToFileURL(file).href;
  page.on("pageerror", (err) => unexpected.push(err.message));
  page.on("request", (req) => {
    if (req.url() !== url) unexpected.push(req.url());
  });
  await page.goto(url);
  return page;
}
test("the offline tour connects parallel calls to receipts and local review decisions", async (t) => {
  const page = await open(t, 1280, "en-US");
  assert.match(await page.innerText("#caption"), /33\.677 s/);
  assert.deepEqual(await page.locator(".desk.on").allTextContents(), [
    "Review A",
    "Review B",
  ]);
  await page.locator(".lane").nth(1).click();
  assert.equal(await page.innerText("#elapsed"), "14.144");
  assert.equal(await page.innerText("#quote"), "The startup script is start.");
  await page.locator(".desk").nth(2).click();
  assert.equal(await page.innerText("#elapsed"), "14.147");
  assert.match(await page.innerText("#quote"), /not supplied/);
  await page.click("#showFinal");
  assert.equal(await page.innerText("#elapsed"), "62.567");
  assert.equal(
    await page.innerText("#quote"),
    "The startup script is start.\nClick Create snapshot → Run → Approve.",
  );
  assert.equal(await page.locator("#quote span").count(), 2);
  await page.click("#return");
  assert.match(await page.innerText("#result"), /launch record/);
  await page.click("#undo");
  await page.click("#approve");
  assert.match(await page.innerText("#result"), /does not prove/);
  await page.reload();
  await page.click("#showFinal");
  assert.ok(await page.isVisible("#approve"));
  await page.focus("#scrub");
  await page.keyboard.press("Home");
  assert.equal(await page.innerText("#ref"), "01 / 04");
  await page.keyboard.press("End");
  assert.equal(await page.innerText("#ref"), "04 / 04");
});
test("each desk and the playback controls fit a narrow screen in both languages", async (t) => {
  const page = await open(t, 320, "zh-CN");
  assert.equal(await page.innerText("#person"), "审查员 B");
  for (const lang of ["zh-CN", "en"]) {
    assert.equal(await page.getAttribute("html", "lang"), lang);
    for (const desk of await page.locator(".desk").all()) {
      await desk.click();
      assert.equal(await page.innerText("#person"), await desk.innerText());
      assert.ok(
        await page.evaluate(() => {
          if (
            document.documentElement.scrollWidth > innerWidth ||
            scrollX !== 0
          )
            return false;
          return [
            ...document.querySelectorAll(
              ".desk,.desk canvas,#play,#scrub,#report",
            ),
          ].every((el) => {
            const rect = el.getBoundingClientRect();
            const bounds = el
              .closest("#room,.player,main")
              .getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.left >= Math.max(0, bounds.left) - 1 &&
              rect.right <= Math.min(innerWidth, bounds.right) + 1
            );
          });
        }),
      );
    }
    await page.click("#launch");
    assert.match(
      await page.inputValue("#command"),
      /^npx https:\/\/github\.com\/BingGuanqi\/pixel-crew\/releases\/download\/v[\d.]+\/pixel-crew\.tgz --open$/,
    );
    await page.keyboard.press("Escape");
    await page.click("#language");
  }
});
