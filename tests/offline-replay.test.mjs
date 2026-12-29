import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { timing } from "../public/timing.js";
import { timingMarkdown } from "../public/replay.js";
import { readReport, occupancy, maxBytes } from "../tools/replay/report.js";

const sample = timing({
  startedAt: 1000,
  deliveredAt: 1011,
  calls: [
    { i: 1, start: 1001, end: 1007 },
    { i: 1, start: 1007, end: 1007 },
    { i: 3, start: 1001, end: 1004 },
    { i: 4, start: 1002, end: 1006 },
    { i: 3, start: 1007, end: 1010 },
  ],
});
test("Read anonymous office exports, count triple overlap once and preserve 1 ms gaps", () => {
  assert.deepEqual(occupancy(sample), [
    { total: 2, first: 0 },
    { total: 4, first: 6 },
    { total: 5, first: 1 },
  ]);
  for (const en of [true, false]) {
    const md = timingMarkdown(sample, en);
    assert.deepEqual(readReport(md.replaceAll("\n", "\r\n")), sample);
    for (const bad of [
      md + md,
      md.replace("A1", "D1"),
      md.replace("0.011", "0.010"),
      md.replace("0.005", "0.009"),
      md.replace("0.007 |", "0.006 |"),
      md.slice(1),
      "<p>outside</p>" + md,
    ])
      assert.equal(readReport(bad), null);
  }
  for (const n of [256, 257]) {
    const trace = timing({
      startedAt: 0,
      deliveredAt: n,
      calls: Array.from({ length: n }, (_, i) => ({
        i: i % 5,
        start: i,
        end: i + 1,
      })),
    });
    assert.deepEqual(
      readReport(timingMarkdown(trace, true)),
      n === 256 ? trace : null,
    );
  }
});

test("Offline player follows the README, imports only the selected trace and re-exports in either language", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-play-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "replay.html");
  execFileSync(process.execPath, ["tools/replay/build.mjs", path]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    locale: "en-US",
    viewport: { width: 320, height: 800 },
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) errors.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL(path).href);
  const save = async (ext) => {
    const wait = page.waitForEvent("download");
    await page.click("#" + ext);
    const file = await wait;
    assert.equal(file.suggestedFilename(), "pixel-crew-replay." + ext);
    return readFileSync(await file.path());
  };
  const pick = (raw) =>
    page.locator("#file").setInputFiles({
      name: "private-name.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(raw),
    });
  const cursor = () => page.inputValue(".replayScrub");
  const fits = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      320,
    );
  const checkReadme = async (lang) => {
    const md = (await save("md")).toString();
    assert.ok(
      readFileSync(lang === "en" ? "README.md" : "README.zh-CN.md", "utf8")
        .replaceAll("\r\n", "\n")
        .includes(md),
    );
    assert.equal(
      (await save("svg")).toString(),
      readFileSync("docs/replay-" + lang + ".svg", "utf8").replaceAll(
        "\r\n",
        "\n",
      ),
    );
    // The office draws into an attached canvas, including after a locale switch.
    const reference = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      document.body.append(canvas);
      drawTiming(canvas, recording, english);
      canvas.remove();
      return canvas.toDataURL().split(",")[1];
    });
    assert.ok((await save("png")).equals(Buffer.from(reference, "base64")));
    await fits();
  };
  await checkReadme("en");
  await page.click(".part");
  assert.equal(await cursor(), "14147");
  await page.click('[data-replay="next"]');
  assert.equal(await cursor(), "47824");
  await page.click("#lang");
  assert.equal(await cursor(), "47824");
  assert.match(await page.innerText(".replayState"), /1 ms/);
  await checkReadme("zh");
  const md = timingMarkdown(sample, true);
  await pick(md);
  await page.waitForSelector("#reset");
  assert.equal(await page.isVisible("#answer"), false);
  assert.equal(await cursor(), "0");
  assert.doesNotMatch(await page.innerText("body"), /质量主管|private-name/);
  await page.click(".part");
  assert.equal(await page.locator(".isCalling").count(), 2);
  await page.click('[data-replay="parallel"]');
  assert.equal(await page.locator(".isCalling").count(), 3);
  assert.equal(await cursor(), "2");
  assert.equal((await save("md")).toString(), timingMarkdown(sample, false));
  await pick("x".repeat(maxBytes + 1));
  await page.waitForSelector("#feedback.error");
  assert.match(await page.innerText("#feedback"), /64 KiB/);
  await page.fill("#paste", md.replace("A1", "X1"));
  await page.click("#load");
  assert.match(await page.innerText("#feedback"), /256/);
  assert.equal(await cursor(), "2");
  const solo = timing({
    startedAt: 0,
    deliveredAt: 5,
    calls: [{ i: 4, start: 0, end: 5 }],
  });
  await page.fill("#paste", timingMarkdown(solo, false));
  await page.click("#load");
  assert.equal(await page.inputValue("#paste"), "");
  assert.equal(await page.locator(".part:disabled").count(), 2);
  assert.equal(await page.locator(".replayLane").count(), 1);
  assert.equal((await save("md")).toString(), timingMarkdown(solo, false));
  const png = await save("png");
  assert.equal(png.readUInt32BE(16), 1080);
  assert.equal(png.readUInt32BE(20), 426);
  await fits();
  await page.click("#reset");
  assert.equal(await cursor(), "0");
  assert.equal(await page.locator(".replayLane").count(), 3);
  assert.equal(await page.innerText("#elapsed"), "62.567 秒交付");
  assert.match(await page.innerText(".replayMetrics"), /33\.677 s/);
  assert.equal(await page.isVisible("#reset"), false);
  assert.equal(await page.isVisible("#answer"), true);
  assert.deepEqual(errors, []);
});
