import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
test("Standalone comparison works offline and exports only field names", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "crew-compare-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const html = join(root, "compare.html");
  execFileSync(process.execPath, ["tools/build-compare.mjs", html]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const requests = [],
    errors = [];
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 800 },
    offline: true,
  });
  page.setDefaultTimeout(4000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) requests.push(r.url());
  });
  await page.goto(pathToFileURL(html).href);
  assert.deepEqual(errors, []);
  const load = async (field, raw) =>
    page.locator("#" + field).setInputFiles({
      name: "private-filename.json",
      mimeType: "application/json",
      buffer: Buffer.from(raw),
    });
  const before = {
    name: "private-project",
    scripts: { build: "old executable", test: "unchanged" },
    dependencies: { lib: "private-url" },
    devDependencies: { removed: "1" },
  };
  const after = {
    name: "private-project",
    scripts: { build: "new executable", test: "unchanged" },
    dependencies: { lib: "private-url", helper: "1" },
  };
  await load("before", JSON.stringify(before));
  await load("after", JSON.stringify(after));
  await page.waitForSelector("#report:not([hidden])");
  assert.equal(await page.locator(".entry").count(), 3);
  assert.match(await page.innerText("#stats"), /Changed 1/);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  const download = page.waitForEvent("download");
  await page.click("#save");
  const output = readFileSync(await (await download).path(), "utf8");
  assert.match(output, /Added 1\ndependencies · "helper"/);
  assert.doesNotMatch(output, /private|executable|unchanged/);
  await page.click("#swap");
  assert.match(await page.innerText(".entry:has(.removed)"), /helper/);
  await page.click("#lang");
  assert.match(await page.innerText("#stats"), /修改 1/);
  await load("after", "invalid");
  await page.waitForSelector(".slot.error");
  assert.equal(await page.isVisible("#report"), false);
  await load("after", JSON.stringify(after));
  await page.waitForSelector("#report:not([hidden])");
  assert.match(await page.innerText("#summary"), /没有变化/);
  await load("before", JSON.stringify({ ...before, name: "other" }));
  await page.waitForSelector("#warning:not(:empty)");
  await page.click("#clear");
  assert.equal(await page.isVisible("#report"), false);
  assert.doesNotMatch(
    await page.innerText("body"),
    /private-project|private-filename/,
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
});
