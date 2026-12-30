import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { timing } from "../public/timing.js";
import { timingMarkdown } from "../public/replay.js";
import {
  readReport,
  occupancy,
  maxBytes,
  pairs,
} from "../tools/replay/report.js";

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

test("Pair totals count repeated intersections, keep simultaneous pairs separate and ignore touching edges", () => {
  const trace = {
    rows: [
      [
        [0, 5],
        [5, 5],
        [6, 9],
      ],
      [
        [1, 4],
        [5, 7],
      ],
      [[3, 8]],
      [[9, 10]],
    ],
  };
  assert.deepEqual(pairs(trace), [
    { left: 0, right: 1, first: 1, total: 4 },
    { left: 0, right: 2, first: 3, total: 4 },
    { left: 1, right: 2, first: 3, total: 3 },
  ]);
  assert.deepEqual(pairs({ rows: [[[1, 1]], [[0, 2]]] }), []);
});

test("Desks inspect the selected call while the chart keeps all active agents visible", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-desks-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "office.html");
  execFileSync(process.execPath, ["tools/replay/build.mjs", file]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    offline: true,
    locale: "en-US",
    viewport: { width: 320, height: 720 },
  });
  p.setDefaultTimeout(5000);
  await p.goto(pathToFileURL(file).href);
  const desks = p.locator(".desk");
  const focus = p.locator('.desk[aria-pressed="true"]');
  const inspect = async (index, id, at, active) => {
    await desks.nth(index).press("Enter");
    assert.equal(await p.inputValue(".replayScrub"), String(at));
    assert.ok((await p.innerText("#stamp")).startsWith(id + " · "));
    assert.equal(await p.locator('.desk:not([data-call=""])').count(), active);
    assert.equal(await p.locator(".isCalling").count(), active);
    assert.equal(
      await focus.textContent(),
      await desks.nth(index).textContent(),
    );
  };
  await inspect(0, "A1", 2, 1);
  await inspect(0, "A2", 47826, 1);
  await inspect(0, "A1", 2, 1);
  await inspect(1, "B1", 14144, 1);
  await p.click('[data-replay="lane2"]');
  assert.match(await p.innerText("#stamp"), /^C1/);
  assert.match(await p.innerText("#reading"), /combined tip/);
  await p.click("#lang");
  assert.match(await p.innerText("#reading"), /两行提示/);
  assert.match(await p.innerText(".pair"), /33\.677 s/);
  await p.click(".pair");
  assert.equal(await p.inputValue(".replayScrub"), "14147");
  assert.match(await p.innerText("#stamp"), /^B1/);
  await inspect(2, "C1", 14147, 2);
  await p.click('[data-replay="next"]');
  assert.match(await p.innerText("#stamp"), /^B1/);
  await p.click('[data-replay="next"]');
  assert.equal(await focus.count(), 0);
  await p.fill("#paste", timingMarkdown(sample, true));
  await p.click("#load");
  assert.equal(await p.locator(".pair").count(), 3);
  assert.doesNotMatch(await p.innerText("body"), /主管|审查|start/);
  await inspect(0, "A1", 1, 2);
  await inspect(0, "A2", 7, 1);
  assert.equal(await focus.getAttribute("data-call"), "");
  await p.locator(".pair").last().press("Space");
  assert.equal(await p.inputValue(".replayScrub"), "2");
  assert.match(await p.innerText("#stamp"), /^B1/);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await p.click("#reset");
  assert.equal(await p.locator(".pair").count(), 1);
  assert.equal(await focus.count(), 0);
});

test("The two GitHub covers follow the recorded calls and offer a still frame", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "no-preference",
  });
  const requests = [];
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) requests.push(r.url());
  });
  for (const [lang, doc, section] of [
    ["en", "README.md", "inside-the-recording"],
    ["zh", "README.zh-CN.md", "实录复盘"],
  ]) {
    const path = "docs/shift-" + lang + ".svg";
    const md = readFileSync(doc, "utf8").replaceAll("\r\n", "\n");
    const still = path.replace(".svg", "-still.svg");
    assert(
      md.includes(
        '[<picture><source media="(prefers-reduced-motion: reduce)" srcset="' +
          still +
          '"><img src="' +
          path +
          '"',
      ),
    );
    const hero = md.split("## ")[0];
    const review = "https://bingguanqi.github.io/pixel-crew/#" + lang;
    assert(hero.includes("</picture>](" + review + ")"));
    assert(hero.includes("](#" + section + ")"));
    assert.equal(
      readFileSync(still, "utf8").replaceAll("\r\n", "\n"),
      readFileSync(path, "utf8")
        .replaceAll("\r\n", "\n")
        .replace(/<style>[^]*?<\/style>/, ""),
    );
    const recording = md.match(
      /<details>\n<summary>\d+ [^\n]+<\/summary>[^]*?<\/details>/,
    )[0];
    const trace = readReport(recording);
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(pathToFileURL(path).href);
    const frame = (ms) =>
      page.evaluate((ms) => {
        for (const anim of document.getAnimations()) {
          anim.pause();
          anim.currentTime = ms;
        }
        const lit = (selector) =>
          [...document.querySelectorAll(selector)].map((el) =>
            Number(getComputedStyle(el).opacity),
          );
        return [lit("rect[class^=work]"), lit("text[class^=stage]")];
      }, ms);
    for (const [time, stage] of [
      [100, 0],
      [20000, 1],
      [50000, 2],
      [65000, 3],
    ]) {
      const seats = trace.rows.map((row) =>
        Number(row.some(([start, end]) => start <= time && time < end)),
      );
      assert.deepEqual(await frame((time * 15000) / trace.elapsed), [
        seats,
        [0, 1, 2, 3].map((i) => Number(stage === i)),
      ]);
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.deepEqual(await frame(0), [
      [0, 1, 1],
      [0, 1, 0, 0],
    ]);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  }
  assert.deepEqual(requests, []);
});

test("README ZIP follows the imported trace, including gaps and instantaneous calls", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-readme-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "player.html");
  execFileSync(process.execPath, ["tools/replay/build.mjs", path]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
    locale: "en-US",
    viewport: { width: 320, height: 700 },
  });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("request", (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url());
  });
  await page.goto(pathToFileURL(path).href);
  await page.locator("#showKit").press("Enter");
  // Opening <details> queues a toggle event. Its handler sets the image
  // source, so decoding the always-present element can race that event.
  await page.locator("#cover[src]").evaluate((img) => img.decode());
  assert(await page.isChecked("#freeze"));
  assert.match(await page.inputValue("#embed"), /33\.677/);
  await page.setInputFiles("#file", {
    name: "sensitive-report.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(timingMarkdown(sample, true)),
  });
  await page.waitForSelector("#reset");
  await page.click("#lang");
  const md = await page.inputValue("#embed");
  assert.match(md, /5 次调用 · 0\.011 秒交付 · 0\.005 秒并行/);
  await page.uncheck("#freeze");
  const download = page.waitForEvent("download");
  await page.click("#downloadKit");
  const zip = await download;
  assert.equal(zip.suggestedFilename(), "pixel-crew-desks.zip");
  const bytes = readFileSync(await zip.path());
  assert.equal(bytes.readUInt32LE(bytes.length - 22), 0x06054b50);
  assert.equal(bytes.readUInt16LE(bytes.length - 12), 3);
  const members = [];
  let pos = bytes.readUInt32LE(bytes.length - 6);
  for (const name of ["pixel-crew.svg", "pixel-crew-still.svg", "embed.md"]) {
    assert.equal(bytes.readUInt32LE(pos), 0x02014b50);
    const offset = bytes.readUInt32LE(pos + 42);
    assert.equal(bytes.readUInt32LE(offset), 0x04034b50);
    assert.equal(
      bytes.toString("utf8", pos + 46, pos + 46 + name.length),
      name,
    );
    assert.equal(
      bytes.toString("utf8", offset + 30, offset + 30 + name.length),
      name,
    );
    const begin = offset + 30 + name.length;
    members.push(
      bytes.toString("utf8", begin, begin + bytes.readUInt32LE(pos + 24)),
    );
    pos += 46 + name.length;
  }
  const [animated, still, embed] = members;
  assert.equal(embed, md);
  assert.equal(still, animated.replace(/<style>[^]*?<\/style>/, ""));
  assert.doesNotMatch(
    animated,
    /<script|href=|sensitive|33\.677|质量主管|Review A/,
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  const frames = await browser.newPage({
    offline: true,
    reducedMotion: "no-preference",
  });
  const file = join(dir, "desks.svg");
  writeFileSync(file, animated);
  await frames.goto(pathToFileURL(file).href);
  const seats = (ms) =>
    frames.evaluate(
      (at) => {
        for (const a of document.getAnimations()) {
          a.pause();
          a.currentTime = at;
        }
        return [...document.querySelectorAll("rect[class^=work]")].map((r) =>
          Number(getComputedStyle(r).opacity),
        );
      },
      (15000 * ms) / sample.elapsed,
    );
  for (const time of [0.5, 1.5, 2.5, 3.5, 4.5, 7.5, 9.5, 10.5, 11.5]) {
    assert.deepEqual(
      await seats(time),
      sample.rows.map((row) =>
        Number(row.some(([a, b]) => a <= time && time < b)),
      ),
    );
  }
  await frames.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual(await seats(0), [1, 1, 1]);
  await page.click("#reset");
  assert.match(await page.inputValue("#embed"), /33\.677/);
  assert.deepEqual(errors, []);
});

test("Compare offline deliveries and carry only selected times into a clean HTML player", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-set-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const file = join(dir, "initial.html");
  execFileSync(process.execPath, ["tools/replay/build.mjs", file]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    offline: true,
    viewport: { width: 320, height: 840 },
  });
  const errors = [];
  p.on("request", (r) => {
    if (!r.url().startsWith("file:")) errors.push(r.url());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(8500);
  const load = async (file) => p.goto(pathToFileURL(file).href);
  const save = async (key, to) => {
    const pending = p.waitForEvent("download");
    await p.click("#" + key);
    const saved = await pending;
    assert.equal(
      saved.suggestedFilename(),
      key === "saveAll" ? "pixel-crew-jobs.html" : "pixel-crew-replay.html",
    );
    await saved.saveAs(to);
    const raw = readFileSync(to, "utf8");
    assert.doesNotMatch(raw, /private-filename|private-draft|private-value/);
    return raw;
  };
  await load(file);
  await p.click("#compare");
  assert.match(await p.innerText("#difference"), /−37\.337 s.*−27\.129 s/);
  assert.equal(await p.inputValue(".replayScrub"), "10150");
  assert.equal(await p.locator(".isCalling").count(), 2);
  await p.click("#pin");
  await p.locator("#jobs button").first().press("Enter");
  await p.click("#lang");
  assert.match(await p.innerText("#difference"), /基准 02.*\+37\.337 s/);
  assert.equal(await p.isVisible("#answer"), true);
  const row = timingMarkdown(sample, true);
  const other = timingMarkdown(
    timing({
      startedAt: 0,
      deliveredAt: 987654,
      calls: [{ i: 0, start: 0, end: 987654 }],
    }),
    false,
  );
  const pick = async (...items) =>
    p.setInputFiles(
      "#file",
      items.map((text, i) => ({
        name: "private-filename-" + i + ".md",
        mimeType: "text/markdown",
        buffer: Buffer.from(text),
      })),
    );
  await pick(...Array(25).fill(row));
  await p.waitForSelector("#loadError:not(:empty)");
  assert.match(await p.innerText("#loadError"), /24/);
  await pick(row, "private-value", other);
  await p.locator("#loadError").filter({ hasText: "第 2 份" }).waitFor();
  assert.match(await p.innerText("#difference"), /基准 02.*\+37\.337 s/);
  await pick(other, ...Array(23).fill(row));
  await p.waitForFunction(
    () => document.querySelectorAll("#jobs button").length === 24,
  );
  assert.equal(await p.innerText("#loadError"), "");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  assert.equal(
    await p.locator("#jobs button[aria-pressed=true]").innerText(),
    "24",
  );
  await p.locator("#jobs button").nth(2).click();
  await p.click("#pin");
  await p.locator("#jobs button").last().click();
  await p.fill("#paste", "private-draft");
  const all = join(dir, "group.html");
  const raw = await save("saveAll", all);
  assert.match(raw, /987654/);
  await load(all);
  assert.equal(await p.innerText("#jobs .base"), "03");
  assert.equal(await p.innerText("#jobs [aria-pressed=true]"), "24");
  assert.match(await p.innerText("#difference"), /same/);
  assert.equal(await p.inputValue("#paste"), "");
  assert.equal(await p.isVisible("#answer"), false);
  assert.equal(await save("saveAll", join(dir, "again.html")), raw);
  const one = join(dir, "single.html");
  const selected = await save("html", one);
  assert.doesNotMatch(selected, /987654/);
  await load(one);
  assert.equal(await p.isVisible("#collection"), false);
  assert.equal(await p.isVisible("#answer"), false);
  assert.deepEqual(await p.evaluate(() => current), sample);
  await p.click("#reset");
  assert.equal(await p.isVisible("#answer"), true);
  assert.deepEqual(errors, []);
});
