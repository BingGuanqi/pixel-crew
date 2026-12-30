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

test("Pages keeps review local and waits for an explicit public CI check", async (t) => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const dir = mkdtempSync(join(tmpdir(), "crew-site-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const out = join(dir, "site");
  execFileSync(process.execPath, ["tools/build-pages.mjs", out]);
  assert.deepEqual(readdirSync(out).sort(), [
    ".nojekyll",
    "actions.html",
    "ci.svg",
    "handoff.html",
    "index.html",
    "issue.html",
    "sessions.html",
    "tools.html",
  ]);
  const root = "https://bingguanqi.github.io/pixel-crew/";
  const browser = await chromium.launch();
  t.after(() => browser.close());
  for (const [lang, width, doc] of [
    ["zh", 320, "README.zh-CN.md"],
    ["en", 1280, "README.md"],
  ]) {
    const md = readFileSync(doc, "utf8");
    const start = root + "#" + lang;
    const board = root + "actions.html#" + lang;
    assert(md.includes("](" + start + ")"));
    assert(md.includes("](" + board + ")"));
    assert(md.includes("](" + root + "sessions.html#" + lang + ")"));
    assert(md.includes("](" + root + "tools.html#" + lang + ")"));
    const page = await browser.newPage({
      locale: lang === "zh" ? "en-US" : "zh-CN",
      viewport: { width, height: 720 },
    });
    const errors = [],
      requests = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      const req = route.request();
      const url = req.url();
      if (url === root || url === root + "actions.html")
        return route.fulfill({
          path: join(out, url === root ? "index.html" : "actions.html"),
          contentType: "text/html",
        });
      requests.push([req.method(), url]);
      return route.abort();
    });
    const fits = async () =>
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await page.goto(start);
    assert(await page.isVisible("#sessions"));
    assert.equal(
      await page.getAttribute("#sessions", "href"),
      "sessions.html#" + lang,
    );
    assert.equal(
      await page.getAttribute("#other", "href"),
      "tools.html#" + lang,
    );
    const expected = lang === "zh" ? "zh-CN" : "en";
    assert.equal(await page.getAttribute("html", "lang"), expected);
    await page.locator(".desk").nth(2).click();
    await page.click("#showFinal");
    await page.click("#return");
    await fits();
    assert.equal(
      await page.getAttribute("#suggest", "href"),
      "https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md",
    );
    await page.click("#next");
    assert(md.includes(await page.inputValue("#command")));
    assert.match(await page.innerText("#requirements"), /22\.13\.0/);
    await page.click("#close");
    if (width === 320) {
      await page.click("#back");
      assert(
        await page
          .locator(".desk")
          .first()
          .evaluate((e) => e === document.activeElement),
      );
    }
    await page.click("#ci");
    await page.waitForURL(board);
    await fits();
    assert.equal(await page.getAttribute("html", "lang"), expected);
    await page.click("#lang");
    await page.click("#tour");
    await page.waitForURL(root + (lang === "zh" ? "#en" : "#zh"));
    assert.notEqual(await page.getAttribute("html", "lang"), expected);
    assert.equal(
      await page.getAttribute("#sessions", "href"),
      "sessions.html" + (lang === "zh" ? "#en" : "#zh"),
    );
    await page.click("#ci");
    await page.locator("#sample").waitFor();
    assert.deepEqual(requests, []);
    const sent = page.waitForRequest("https://api.github.com/**", {
      timeout: 5000,
    });
    await page.click("#sample");
    const query = await sent;
    assert.match(
      query.url(),
      /^https:\/\/api\.github\.com\/repos\/BingGuanqi\/pixel-crew\/actions\/runs\?/i,
    );
    assert.deepEqual(requests, [["GET", query.url()]]);
    assert.deepEqual(errors, []);
    await page.close();
  }
});

test("stage jumps and scrubbing distinguish active calls, recorded replies and a pending decision", async (t) => {
  const page = await open(t, 320, "en-US");
  const steps = page.locator("#phases button");
  for (const [idx, at, live] of [
    [0, "0.002", 1],
    [1, "14.147", 2],
    [2, "47.826", 1],
    [3, "62.567", 0],
  ]) {
    await steps.nth(idx).press("Enter");
    assert.equal(await page.innerText("#elapsed"), at);
    assert.equal(await steps.nth(idx).getAttribute("aria-current"), "step");
    assert.equal(await page.locator(".desk.on").count(), live);
    assert.equal(await page.isVisible("#approve"), idx === 3);
    if (idx === 1)
      assert.match(
        await page.innerText("#receipt"),
        /Recorded reply at 47.824/,
      );
    if (idx === 2) assert.ok(await page.isHidden("#quote"));
  }
  await page.click("#return");
  for (const [ms, live] of [
    [14141, 0],
    [14144, 1],
    [14147, 2],
    [47824, 1],
    [47825, 0],
    [47826, 1],
    [62565, 0],
    [62566, 0],
    [62567, 0],
  ]) {
    await page.locator("#scrub").evaluate((el, time) => {
      el.value = time;
      el.dispatchEvent(new Event("input"));
    }, ms);
    assert.equal(await page.locator(".desk.on").count(), live);
    assert.equal(await page.isVisible("#undo"), ms === 62567);
  }
  assert.match(await page.innerText("#result"), /launch record/);
  assert.equal(new URL(page.url()).hash, "");
});

test("README links land on the intended stage without sharing a decision", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-stages-"));
  const browser = await chromium.launch();
  t.after(async () => {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const out = join(dir, "site");
  execFileSync(process.execPath, ["tools/build-pages.mjs", out]);
  const root = "https://bingguanqi.github.io/pixel-crew/";
  const { readFileSync } = await import("node:fs");
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 320, height: 640 } });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    if (route.request().url() === root)
      return route.fulfill({ path: join(out, "index.html") });
    errors.push(route.request().url());
    return route.abort();
  });
  for (const lang of ["zh", "en"]) {
    const md = readFileSync(
      lang === "zh" ? "README.zh-CN.md" : "README.md",
      "utf8",
    );
    for (const stage of ["assign", "parallel", "review", "decide"]) {
      const url = root + "#" + lang + "/" + stage;
      assert.ok(md.includes("](" + url + ")"));
      await page.goto(url);
      await page
        .locator(
          '#phases [aria-current="step"][href="#' + lang + "/" + stage + '"]',
        )
        .waitFor();
      assert.equal(
        await page.getAttribute("html", "lang"),
        lang === "zh" ? "zh-CN" : "en",
      );
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.click("#approve");
    assert.equal(page.url(), root + "#" + lang + "/decide");
    await page.reload();
    assert.ok(await page.isVisible("#approve"));
    await page.locator("#phases a").nth(2).press("Enter");
    assert.equal(page.url(), root + "#" + lang + "/review");
    await page.click("#language");
    assert.equal(
      page.url(),
      root + (lang === "zh" ? "#en" : "#zh") + "/review",
    );
    await page.click("#showFinal");
    assert.equal(await page.innerText("#elapsed"), "62.567");
  }
  assert.deepEqual(errors, []);
});
