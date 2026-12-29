import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

async function openTool(t) {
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
  t.after(() => {
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  });
  return { page, load, root };
}

test("Standalone comparison works offline and exports only field names", async (t) => {
  const { page, load } = await openTool(t);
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
});

test("Reject a lockfile and recover each side independently without stale exports", async (t) => {
  const { page, load } = await openTool(t);
  const first = page.locator(".slot").first(),
    second = page.locator(".slot").last();
  const restore = (slot) => slot.locator(".restore").click();
  await load("before", JSON.stringify({ scripts: { test: "one" } }));
  await load("after", JSON.stringify({ scripts: { test: "two" } }));
  await page.waitForSelector("#report:not([hidden])");
  const expected = await page.innerText("#report");
  const lock = JSON.stringify({
    name: "project",
    lockfileVersion: 3,
    packages: {},
  });
  await load("after", lock);
  await page.waitForSelector(".slot.error");
  assert.match(await second.innerText(), /lockfile/);
  assert.equal(await page.isVisible("#save"), false);
  assert.equal(await page.isEnabled("#swap"), false);
  await load("after", "{");
  await page.waitForSelector("#afterHint:text('Invalid JSON')");
  await load("before", "x".repeat(1000001));
  await page.waitForSelector("#beforeHint:text('1 MB')");
  assert.equal(await page.locator(".restore:visible").count(), 2);
  await page.click("#lang");
  await restore(first);
  assert.equal(await page.isVisible("#report"), false);
  assert.equal(await page.innerText("#rows"), "");
  await restore(second);
  assert.equal(await page.evaluate(() => document.activeElement.id), "after");
  await page.click("#lang");
  assert.equal(await page.innerText("#report"), expected);
  await load("after", lock);
  await page.waitForSelector(".slot.error");
  await page.click("#clear");
  assert.equal(await page.isVisible(".restore:visible"), false);
  assert.doesNotMatch(await page.textContent("body"), /private-filename/);
});

test("Paste without clipboard access, correct in place and discard the draft on Escape", async (t) => {
  const { page } = await openTool(t);
  const paste = page.locator(".paste");
  await paste.first().press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "draft");
  await page.fill(
    "#draft",
    '{"name":"hidden","scripts":{"lint":"private command"}}',
  );
  await page.click("#apply");
  assert.equal(await page.inputValue("#draft"), "");
  await paste.last().click();
  for (const [raw, error] of [
    ['{"name":"hidden","lockfileVersion":2}', /lockfile/],
    ['{"scripts":{"lint":false}}', /string/],
    ["{}", /package.json/],
    ["{", /Invalid JSON/],
  ]) {
    await page.fill("#draft", raw);
    await page.click("#apply");
    assert.match(await page.innerText("#pasteError"), error);
    assert.equal(await page.inputValue("#draft"), raw);
  }
  await page.fill(
    "#draft",
    '{"name":"hidden","scripts":{"lint":"new command"}}',
  );
  await page.click("#apply");
  assert.equal(await page.isVisible("dialog"), false);
  assert.match(await page.innerText("#stats"), /Changed 1/);
  await paste.first().click();
  await page.fill("#draft", "private edit");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await page.inputValue("#draft"), "");
  assert.match(await page.innerText("#stats"), /Changed 1/);
  const download = page.waitForEvent("download");
  await page.click("#save");
  const report = readFileSync(await (await download).path(), "utf8");
  assert.match(report, /scripts · "lint"/);
  assert.doesNotMatch(report, /hidden|private|command/);
});

test("A slow file cannot overwrite a paste or reappear after Clear", async (t) => {
  const { page, load } = await openTool(t);
  await page.evaluate(() => {
    const text = File.prototype.text;
    File.prototype.text = async function () {
      const raw = await text.call(this);
      if (raw.includes("slow"))
        await new Promise((resolve) => (window.release = resolve));
      return raw;
    };
  });
  const slow = async () => {
    await load("before", '{"name":"slow"}');
    await page.waitForFunction(() => !!window.release);
  };
  const finish = async () =>
    page.evaluate(async () => {
      window.release();
      delete window.release;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  await slow();
  await page.locator(".paste").first().click();
  await page.fill("#draft", '{"name":"pasted"}');
  await page.click("#apply");
  await finish();
  assert.match(await page.innerText("#beforeHint"), /pasted/);
  await slow();
  await page.click("#clear");
  await finish();
  assert.equal(await page.isVisible("#report"), false);
  assert.match(await page.innerText("#beforeHint"), /Drop a JSON/);
});

test("Fixing a broken file in place preserves the baseline and restores export", async (t) => {
  const { page, load, root } = await openTool(t);
  await load(
    "before",
    JSON.stringify({ name: "project", dependencies: { lib: "1" } }),
  );
  await page.waitForSelector(".slot.ready");
  const baseline = await page.innerText("#beforeHint");
  const file = join(root, "package.json");
  writeFileSync(file, '{"dependencies":');
  await page.setInputFiles("#after", file);
  await page.waitForSelector(".slot.error");
  assert.match(await page.innerText("#afterHint"), /Invalid JSON/);
  assert.equal(await page.isVisible("#save"), false);
  // Browsers may skip change events when the same path is still selected.
  assert.equal(await page.inputValue("#after"), "");
  writeFileSync(
    file,
    JSON.stringify({ name: "project", dependencies: { lib: "2" } }),
  );
  await page.setInputFiles("#after", file);
  await page.waitForSelector("#report:not([hidden])");
  assert.equal(await page.innerText("#beforeHint"), baseline);
  assert.equal(await page.locator(".slot.error").count(), 0);
  assert.match(await page.innerText("#afterHint"), /package\.json/);
  const download = page.waitForEvent("download");
  await page.click("#save");
  const report = readFileSync(await (await download).path(), "utf8");
  assert.deepEqual(report.split("\n").filter(Boolean), [
    "Manifest changes",
    "Added 0",
    "Changed 1",
    'dependencies · "lib"',
    "Removed 0",
  ]);
});
