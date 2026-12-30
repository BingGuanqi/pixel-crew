import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseLog, parseReplay, encodeReplay } from "../tools/trace/parse.js";

const secret = "excluded-marker";
const ts = (ms) => new Date(Date.UTC(2025, 0, 2) + ms).toISOString();
function codex(ms, id, name, kind = "function_call") {
  return {
    type: "response_item",
    timestamp: ts(ms),
    payload: {
      type: kind + (name ? "" : "_output"),
      name,
      call_id: secret + id,
      arguments: secret,
      output: secret,
    },
  };
}
function claude(ms, role, content) {
  return {
    type: role,
    timestamp: ts(ms),
    sessionId: secret,
    message: { content },
  };
}
const text = (...events) => events.map((e) => JSON.stringify(e)).join("\r\n");
const log = text(
  codex(2, 1, "exec_command"),
  codex(4, 2, "exec_command"),
  codex(5, 3, "apply_patch", "custom_tool_call"),
  codex(6, 2),
  codex(7, 3, undefined, "custom_tool_call"),
  codex(10, 1),
  codex(10, 4, secret),
  codex(10, 4),
  codex(12, 5, "write_stdin"),
);
const second = text(
  claude(3, "assistant", [
    { type: "text", text: secret },
    { type: "tool_use", id: "a", name: "Read", input: secret },
    { type: "tool_use", id: "b", name: "Glob" },
  ]),
  claude(4, "user", [
    { type: "tool_result", tool_use_id: "b", content: secret, is_error: true },
  ]),
  claude(7, "user", [{ type: "tool_result", tool_use_id: "a" }]),
);
test("Tool records match by type and ID, keep zero durations and count three pending calls once", async () => {
  assert.deepEqual(await parseLog(log), {
    source: 1,
    elapsed: 8,
    peak: 3,
    at: 3,
    overlap: 3,
    skipped: 1,
    spans: [
      { g: 0, a: 0, b: 8 },
      { g: 0, a: 2, b: 4 },
      { g: 2, a: 3, b: 5 },
      { g: 4, a: 8, b: 8 },
    ],
  });
  assert.deepEqual(await parseLog(second), {
    source: 2,
    elapsed: 4,
    peak: 2,
    at: 0,
    overlap: 1,
    skipped: 0,
    spans: [
      { g: 3, a: 0, b: 1 },
      { g: 1, a: 0, b: 4 },
    ],
  });
  const few = await parseLog(
    text(
      codex(10, 1, "shell"),
      codex(9, 1),
      codex(10, 2, "Read"),
      codex(12, 2),
      codex(33, 3),
      codex(12, 4, "Edit"),
      codex(13, 4),
    ),
  );
  assert.equal(few.skipped, 2);
  assert.equal(few.overlap, 0);
  assert.equal(few.peak, 1);
});
test("Tool replay rejects ambiguous, malformed, incomplete or oversized inputs without echoing them", async () => {
  for (const [s, error] of [
    [log + "\n" + second, "mixed"],
    [second + "\n" + second.replaceAll(secret, "different"), "mixed"],
    [log + "\n" + log, "duplicate"],
    [log + "\n{" + secret, "invalid"],
    [
      text({ type: "event_msg", payload: { type: "exec_command_end" } }),
      "empty",
    ],
    [
      text(codex(0, 1, "Read"), codex(9, 1, null, "custom_tool_call")),
      "unpaired",
    ],
    [
      text(codex(0, 1, "Read"), { ...codex(7, 1), timestamp: "yesterday" }),
      "unpaired",
    ],
    [
      text(...Array.from({ length: 2001 }, (_, i) => codex(i, i, "Read"))),
      "many",
    ],
    [" ".repeat(32 * 1024 * 1024 + 1), "size"],
  ])
    assert.deepEqual(await parseLog(s), { error });
  const token = new AbortController();
  token.abort();
  assert.equal(await parseLog(log, token.signal), null);
});
test("Overlap and earliest peak match a millisecond sweep across unsorted, simultaneous and adjacent intervals", async () => {
  for (let i = 0; i < 45; i++) {
    const spans = Array.from({ length: i + 1 }, (_, j) => {
      const a = (i * 7 + j * 13) % 21;
      return [a, a + ((j * 31 + i) % 9)];
    });
    const { peak, at, overlap } = await parseLog(
      text(...spans.flatMap(([a, b], j) => [codex(a, j, "Read"), codex(b, j)])),
    );
    const start = Math.min(...spans.map(([a]) => a));
    const active = Array.from(
      { length: 30 },
      (_, n) =>
        spans.filter(([a, b]) => a <= n + start && n + start < b).length,
    );
    assert.equal(peak, Math.max(...active));
    assert.equal(at, active.indexOf(peak));
    assert.equal(overlap, active.filter((n) => n >= 2).length);
  }
});
test("Offline tool replay filters, scrubs, exports fixed labels and clears state on replacement", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pixel-tools-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const path = join(dir, "tools.html");
  execFileSync(process.execPath, ["tools/trace/build.mjs", path]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 850 },
    offline: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL(path).href);
  const open = async (s) => {
    await p.setInputFiles("#pick", {
      name: secret + ".jsonl",
      mimeType: "text/plain",
      buffer: Buffer.from(s),
    });
    await p.waitForFunction(
      () => !document.querySelector("#status").textContent.includes("Reading"),
    );
  };
  await open(log);
  await p.waitForSelector("#events");
  assert.equal(await p.inputValue("#pick"), "");
  assert.equal(await p.innerText("#peak b"), "3");
  assert.equal(await p.innerText("#parallel b"), "0.003s");
  assert.equal(await p.locator(".desk.live").count(), 2);
  await p.click(".desk");
  assert.equal(await p.locator(".event").count(), 2);
  await p.click("#parallel");
  assert.equal(await p.inputValue("#clock"), "2");
  await p.click("#next");
  assert.equal(await p.inputValue("#clock"), "3");
  await p.click("#longest");
  assert.equal(await p.inputValue("#clock"), "0");
  await p.click("#share summary");
  await p.waitForFunction(
    () => document.querySelector("#card").naturalWidth === 1024,
  );
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#download"),
  ]);
  assert.equal(download.suggestedFilename(), "pixel-crew-tools.svg");
  const svg = readFileSync(await download.path(), "utf8");
  assert.match(svg, /Excluded 1/);
  assert.doesNotMatch(svg, /script|<image|href=|2025-01-02/i);
  assert.ok(
    !(svg + (await p.content()) + (await p.inputValue("#md"))).includes(secret),
  );
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth === 320),
  );
  await open("broken");
  assert.match(await p.innerText("#status"), /Previous session retained/);
  assert.equal(await p.locator(".event").count(), 4);
  await open(second);
  await p.waitForFunction(() =>
    document.querySelector("#title").textContent.includes("Claude Code"),
  );
  assert.equal(await p.inputValue("#md"), "");
  assert.equal(await p.getAttribute("#card", "src"), null);
  assert.equal(await p.innerText("#partial"), "");
  await p.click("#lang");
  assert.match(await p.innerText("#title"), /2 次工具调用/);
  await p.click("#reset");
  assert.equal(await p.locator(".event").count(), 0);
  assert.equal(await p.locator("#events").isVisible(), false);
  assert.deepEqual(errors, []);
});

const wrap = (payload) =>
  '<svg xmlns="http://www.w3.org/2000/svg">' + payload + "</svg>";
test("Replay cards discard session identity and recompute peak, overlap, counts and exclusions", async () => {
  for (const raw of [log, second, text(codex(2, 1, "Bash"), codex(2, 1))]) {
    const original = await parseLog(raw);
    const metadata = encodeReplay({
      ...original,
      extra: secret,
      peak: 123,
      overlap: 123,
    });
    assert(!metadata.includes(secret));
    const trace = parseReplay(wrap(metadata + "<title>untrusted</title>"));
    assert.deepEqual(trace, { ...original, source: 0 });
    assert.equal(encodeReplay(trace), metadata);
  }
  const picture = readFileSync("docs/tool-replay.svg", "utf8");
  const example = parseReplay(picture);
  assert.deepEqual(
    [example.at, example.peak, example.elapsed, example.overlap],
    [13, 3, 106, 51],
  );
  assert.deepEqual(
    example.spans
      .filter((s) => s.a <= example.at && s.b > example.at)
      .map((s) => s.g),
    [1, 3, 3],
  );
  for (const path of ["README.md", "README.zh-CN.md"])
    assert(readFileSync(path, "utf8").includes("](docs/tool-replay.svg)"));
});
test("Only bounded ordered numeric tuples can become a tool replay", () => {
  const mark = (s) => '<metadata id="pixel-crew-tools-v1">' + s + "</metadata>";
  const item = mark("[0,[1,0,1]]");
  const rows = Array.from({ length: 2000 }, (_, i) => [i % 5, i, i + 2]);
  const full = wrap(mark(JSON.stringify([0, ...rows])));
  assert.equal(parseReplay(full).overlap, 1999);
  for (const input of [
    "",
    wrap(""),
    wrap(item + item),
    wrap(item).slice(0, -2),
    wrap(item + " ".repeat(1024 * 1024)),
    wrap(item.replace("v1", "v2")),
    wrap(mark(JSON.stringify([0, ...rows, rows.at(-1)]))),
    ...[
      "[]",
      "[0]",
      "[0,[0,0,1],null]",
      "[0,[0,1,2]]",
      "[0,[0,0,3],[0,2,1]]",
      "[0,[2,0,2],[2,0,1]]",
      "[0,[5,0,2]]",
      "[0,[0,0,1.5]]",
      "[0,[0,0,01]]",
      "[0,[0,0,1e7]]",
      "[0,[0,0,1234567890123456]]",
      "[0,[0,0,1,2]]",
      '[0,[0,0,"private"]]',
    ].map((x) => wrap(mark(x))),
  ]) {
    assert.deepEqual(parseReplay(input), { error: "card" });
  }
});
test("A shared SVG reopens all lanes offline without carrying over markup or the previous sharing preference", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "replay-svg-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "viewer.html");
  execFileSync(process.execPath, ["tools/trace/build.mjs", path]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 320, height: 770 },
    locale: "en-US",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL(path).href);
  await p.click("#recording");
  assert.equal(await p.innerText("#parallel b"), "0.051s");
  assert.equal(await p.locator(".desk.live").count(), 2);
  await p.locator(".desk").nth(3).click();
  assert.equal(await p.locator(".event").count(), 3);
  await p.click("#share summary");
  assert(await p.isChecked("#still"));
  async function save(name) {
    const [dl] = await Promise.all([
      p.waitForEvent("download"),
      p.click("#download"),
    ]);
    assert.equal(dl.suggestedFilename(), name);
    return readFileSync(await dl.path(), "utf8");
  }
  const still = await save("pixel-crew-tools.svg");
  assert(!still.includes("<metadata"));
  await p.check("#portable");
  await p.click("#inspect summary");
  assert.equal((await p.textContent("#rows")).split("\n").length, 7);
  const card = await save("pixel-crew-tool-replay.svg");
  assert.deepEqual(
    parseReplay(card),
    parseReplay(readFileSync("docs/tool-replay.svg", "utf8")),
  );
  const receipt = await p.inputValue("#md");
  assert(receipt.includes("pixel-crew-tool-replay.svg"));
  assert.match(receipt, /tools-v1\.3\.1/);
  await p.click("#reset");
  async function open(text) {
    await p.setInputFiles("#pick", {
      name: secret + ".svg",
      mimeType: "image/svg+xml",
      buffer: Buffer.from(text),
    });
  }
  await open(card.replace("<title>", "<title>" + secret));
  await p.waitForSelector("#events");
  assert.equal(await p.locator(".event").count(), 7);
  assert.equal(await p.inputValue("#clock"), "13");
  assert.equal(await p.innerText("#peak b"), "3");
  assert.equal(await p.innerText("#rows"), "");
  assert.equal(await p.inputValue("#md"), "");
  await p.click("#share summary");
  assert(await p.isChecked("#still"));
  assert.equal(await save("pixel-crew-tools.svg"), still);
  await p.check("#portable");
  assert.equal(await save("pixel-crew-tool-replay.svg"), card);
  assert(!((await p.content()) + (await p.inputValue("#md"))).includes(secret));
  await open(still);
  await p.getByText(/No replay data/).waitFor();
  assert.equal(await p.innerText("#peak b"), "3");
  await p.check("#still");
  assert.equal(await p.textContent("#rows"), "");
  assert.equal(await p.locator("#inspect").isVisible(), false);
  assert.deepEqual(errors, []);
});

test("Following counts outstanding requests separately and never invents an end for a partial line", async () => {
  const pending = text(codex(1, 1, "exec_command"), codex(2, 2, "read_file"));
  const tail = JSON.stringify(codex(3, 2));
  const follow = (raw) => parseLog(raw, undefined, true);
  assert.deepEqual(await follow(pending + "\n" + tail.slice(0, -2)), {
    source: 1,
    waiting: [1, 1, 0, 0, 0],
    skipped: 0,
    partial: true,
    replay: null,
  });
  const latest = await follow(pending + "\n" + tail);
  assert.deepEqual(latest.waiting, [1, 0, 0, 0, 0]);
  assert.deepEqual(latest.replay, await parseLog(pending + "\n" + tail));
  assert.equal(latest.partial, false);
  assert.equal(latest.replay.skipped, 1);
  assert.doesNotMatch(JSON.stringify(latest), /excluded-marker/);
  assert.equal((await follow(pending + "\n{\n")).error, "invalid");
  assert.equal((await follow(pending + "\n" + second)).error, "mixed");
  assert.equal((await follow(pending + "\n" + pending)).error, "duplicate");
  assert.deepEqual((await follow(second)).replay, await parseLog(second));
  assert.equal((await parseLog(pending + "\n{")).error, "invalid");
});

test("A local drop follows disk writes, stops at a frozen replay and releases a shortened log", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-follow-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const path = join(dir, "index.html"),
    file = join(dir, secret + ".jsonl");
  execFileSync(process.execPath, ["tools/trace/build.mjs", path]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    offline: true,
    viewport: { width: 320, height: 844 },
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await p.goto(pathToFileURL(path).href);
  const c = await p.context().newCDPSession(p);
  async function drop() {
    const zone = p.locator("#followBox");
    await zone.scrollIntoViewIfNeeded();
    const { x, y } = await zone.boundingBox();
    for (const type of ["dragEnter", "dragOver", "drop"])
      await c.send("Input.dispatchDragEvent", {
        type,
        x: x + 15,
        y: y + 15,
        data: { items: [], files: [file], dragOperationsMask: 1 },
      });
  }
  writeFileSync(file, text(codex(11, 1, "exec_command")) + "\n{");
  await drop();
  await p.waitForFunction(
    () => document.querySelector("#waiting").textContent === "1",
  );
  assert.match(await p.innerText("#watchNote"), /Last line/);
  assert.equal(await p.locator(".desk.live").count(), 1);
  assert.ok(await p.isHidden("#share"));
  appendFileSync(file, JSON.stringify(codex(31, 1)).slice(1) + "\n");
  await p.waitForFunction(
    () => document.querySelector("#paired").textContent === "1",
  );
  assert.equal(await p.innerText("#waiting"), "0");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await p.click("#finish");
  assert.equal(await p.innerText("#longest b"), "0.020s");
  assert.equal(await p.evaluate(() => watch), null);
  await p.click("#reset");
  await drop();
  await p.waitForFunction(
    () => document.querySelector("#paired").textContent === "1",
  );
  writeFileSync(file, "");
  await p.getByText(/File shrank/).waitFor();
  assert.equal(await p.evaluate(() => watch), null);
  assert.ok(await p.isHidden("#monitor"));
  assert.doesNotMatch(await p.content(), /excluded-marker/);
  assert.deepEqual(errors, []);
});

test("Stopping a follow cancels stale reads, including a picker that returns after replacement", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "crew-switch-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const path = join(dir, "index.html");
  execFileSync(process.execPath, ["tools/trace/build.mjs", path]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({ locale: "en-US", offline: true });
  await p.goto(pathToFileURL(path).href);
  const result = await p.evaluate(async (raw) => {
    let count = 0;
    const h = {
      kind: "file",
      name: "local.jsonl",
      getFile: () => {
        count++;
        return new File([raw], "local.jsonl");
      },
    };
    const late = Promise.withResolvers();
    const picking = follow(late.promise);
    el("reset").click();
    late.resolve([h]);
    await picking;
    const unopened = count === 0 && !watch;
    const readLater = Promise.withResolvers();
    const pending = follow(
      Promise.resolve([{ ...h, getFile: () => readLater.promise }]),
    );
    await Promise.resolve();
    await read([new File([raw], "log.jsonl")]);
    readLater.resolve(h.getFile());
    await pending;
    const retained = !watch && data?.spans.length === 4;
    await follow(
      Promise.resolve([{ ...h, getFile: () => ({ size: maxBytes + 1 }) }]),
    );
    return [unopened, retained, !watch, issue];
  }, log);
  assert.deepEqual(result, [true, true, true, "size"]);
});

test("the standalone tool generates re-openable animations from both logs without printing inputs or replacing files", async (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "trace-cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  execFileSync(process.execPath, ["tools/trace/pack.mjs", cwd]);
  const source = join(cwd, secret + " file.jsonl"),
    image = join(cwd, "pixel-crew-motion.svg");
  function run(...args) {
    const { stdout, stderr, status } = spawnSync(
      process.execPath,
      ["pixel-crew-motion.mjs", ...args],
      { cwd, encoding: "utf8" },
    );
    assert(!(stdout + stderr).includes(secret));
    return { stdout, stderr, status };
  }
  for (const input of [log, second]) {
    writeFileSync(source, input);
    const before = run("--inspect", source);
    assert.equal(before.status, 0);
    assert(!existsSync(image));
    const result = run(source);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /\]\(pixel-crew-motion\.svg\)/);
    const svg = readFileSync(image, "utf8");
    assert(!svg.includes(secret));
    assert.doesNotMatch(svg, /2025-01-02|<script|href=|<image/);
    assert.deepEqual(parseReplay(svg), {
      ...(await parseLog(input)),
      source: 0,
    });
    assert.deepEqual(run("--inspect", image), before);
    assert.match(run("--zh", "--inspect", image).stdout, /开始毫秒/);
    assert.equal(run(image).status, 1);
    assert.equal(readFileSync(image, "utf8"), svg);
    rmSync(image);
  }
  for (const bad of [secret, log + "\n" + second, text(codex(1, 1, "Read"))]) {
    writeFileSync(source, bad);
    assert.equal(run(source).status, 1);
    assert(!existsSync(image));
  }
});
test("animated desks light for the union of requests and revert to the first peak with reduced motion", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "motion-desks-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const viewer = join(dir, "viewer.html");
  execFileSync(process.execPath, ["tools/trace/build.mjs", viewer]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    offline: true,
    locale: "en-US",
    reducedMotion: "no-preference",
    viewport: { width: 320, height: 780 },
  });
  const unexpected = [];
  p.on("request", (r) => {
    if (/^https?:/.test(r.url())) unexpected.push(r.url());
  });
  p.on("pageerror", (e) => unexpected.push(e.message));
  await p.goto(pathToFileURL(viewer).href);
  await p.click("#recording");
  await p.locator(".desk").nth(3).click();
  await p.click("#share summary");
  await p.check("#motion");
  await p.click("#inspect summary");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  assert.equal((await p.textContent("#rows")).split("\n").length, 7);
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#download"),
  ]);
  assert.equal(download.suggestedFilename(), "pixel-crew-motion.svg");
  const path = join(dir, download.suggestedFilename());
  await download.saveAs(path);
  const svg = readFileSync(path, "utf8");
  const sample = parseReplay(readFileSync("docs/tool-replay.svg", "utf8"));
  assert.deepEqual(parseReplay(svg), sample);
  assert.deepEqual(
    parseReplay(readFileSync("docs/tool-motion.svg", "utf8")),
    sample,
  );
  assert.match(await p.inputValue("#md"), /pixel-crew-motion\.svg/);
  await p.goto(pathToFileURL(path).href);
  const read = async (ms) =>
    p.evaluate((ms) => {
      for (const a of document.getAnimations()) {
        a.pause();
        a.currentTime = (ms / 106) * 12000;
      }
      return [...document.querySelectorAll("[class^=monitor]")].map((d) =>
        Number(getComputedStyle(d).opacity),
      );
    }, ms);
  for (const ms of [1, 8, 14, 36, 41.5, 47, 64, 83, 94, 105]) {
    assert.deepEqual(
      await read(ms),
      [0, 1, 2, 3, 4].map(
        (i) =>
          +sample.spans.some(({ a, b, g }) => g === i && a <= ms && ms < b),
      ),
    );
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  assert.deepEqual(await read(1), [0, 1, 0, 1, 0]);
  assert.equal(await p.evaluate(() => document.getAnimations().length), 0);
  assert.deepEqual(unexpected, []);
});

test("each README switches the embedded tool animation to a separate peak image", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "picture-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    reducedMotion: "reduce",
  });
  for (const name of ["README.md", "README.zh-CN.md"]) {
    const line = readFileSync(name, "utf8")
      .split(/\r?\n/)
      .find(
        (s) => s.startsWith("[<picture>") && s.includes("docs/tool-motion.svg"),
      );
    assert(line);
    const target = toolsURL + (name === "README.md" ? "#en" : "#zh");
    const suffix = "](" + target + ")";
    assert(line.endsWith("</picture>" + suffix));
    const picture = line.slice(1, -suffix.length);
    const file = join(dir, name + ".html");
    writeFileSync(
      file,
      '<base href="' + pathToFileURL(process.cwd()).href + '/">' + picture,
    );
    await page.goto(pathToFileURL(file).href);
    for (const [mode, src] of [
      ["reduce", "tool-replay.svg"],
      ["no-preference", "tool-motion.svg"],
      ["reduce", "tool-replay.svg"],
    ]) {
      await page.emulateMedia({ reducedMotion: mode });
      await page.waitForFunction(
        (fileName) => {
          const img = document.querySelector("img");
          return (
            img.currentSrc.endsWith(fileName) &&
            img.complete &&
            img.naturalWidth === 1024
          );
        },
        src,
        { timeout: 5000 },
      );
    }
  }
});

test("Tool Replay announces stops with units and pending counts without a live clock", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "replay-stops-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "viewer.html");
  execFileSync(process.execPath, ["tools/trace/build.mjs", path]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({ offline: true, locale: "en-US" });
  await page.goto(pathToFileURL(path).href);
  await page.click("#recording");
  const clock = page.getByRole("slider", {
    name: "Relative time in milliseconds",
  });
  const cue = page.locator("#cue");
  assert.equal(
    await clock.getAttribute("aria-valuetext"),
    "13 of 106 milliseconds, 3 pending",
  );
  assert.equal(await clock.getAttribute("aria-describedby"), "focus");
  assert.match(await page.innerText("#focus"), /3 pending/);
  assert.equal(await page.locator("#transport output").count(), 0);
  assert.equal(await cue.getAttribute("role"), "status");
  await page.click("#next");
  assert.equal(await clock.inputValue(), "34");
  assert.equal(await cue.textContent(), "34 of 106 milliseconds, 2 pending");
  await page.click("#back");
  assert.equal(await clock.inputValue(), "13");
  await clock.press("ArrowRight");
  assert.equal(await clock.inputValue(), "14");
  assert.equal(await cue.textContent(), "");
  await page.click("#lang");
  assert.match(await page.getAttribute("#clock", "aria-label"), /毫秒/);
  await page.click("#peak");
  assert.equal(
    await cue.textContent(),
    "第 13 毫秒，共 106 毫秒，3 个请求等待结果",
  );
  await page.click("#play");
  await page.waitForFunction(
    () => document.querySelector("#clock").valueAsNumber >= 15,
  );
  assert.equal(await cue.textContent(), "");
  await page.click("#play");
  assert.equal(
    await cue.textContent(),
    await page.getAttribute("#clock", "aria-valuetext"),
  );
  await page.click("#reset");
  assert.equal(await cue.textContent(), "");
  assert.equal(await page.getAttribute("#clock", "aria-valuetext"), null);
});

const toolsURL = "https://bingguanqi.github.io/pixel-crew/tools.html";
async function hostedPlayer(t, width = 390) {
  const dir = mkdtempSync(join(tmpdir(), "crew-links-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const file = join(dir, "tools.html");
  execFileSync(process.execPath, ["tools/trace/build.mjs", file, "--pages"]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width, height: 850 },
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const url = route.request().url();
    if (url === toolsURL && route.request().isNavigationRequest())
      return route.fulfill({ path: file, contentType: "text/html" });
    errors.push(url);
    return route.abort();
  });
  await page.addInitScript(() => {
    window.writes = [];
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value) => window.writes.push(value) },
    });
  });
  t.after(() => assert.deepEqual(errors, []));
  return page;
}

test("Pages replays both local formats and shares only reviewed relative timing rows", async (t) => {
  const p = await hostedPlayer(t, 320);
  await p.goto(toolsURL + "#zh");
  assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
  assert.equal(await p.innerText("#parallel b"), "0.051s");
  const load = async (raw) =>
    p.setInputFiles("#pick", {
      name: secret + ".jsonl",
      mimeType: "text/plain",
      buffer: Buffer.from(raw),
    });
  await load(log);
  await p.waitForSelector("#title:text('Codex CLI')");
  assert.equal(p.url(), toolsURL + "#zh/open");
  await p.locator(".desk").first().click();
  await p.click("#linkLabel");
  await p.waitForSelector("#linkOutput");
  const url = toolsURL + "#zh/v1/1.0-0-8.0-2-4.2-3-5.4-8-8.end";
  assert.equal(await p.inputValue("#linkText"), url);
  assert.equal((await p.innerText("#linkRows")).split("\n").length, 5);
  assert(!(await p.content()).includes(secret));
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  assert.deepEqual(await p.evaluate(() => window.writes), []);
  await p.click("#copyLink");
  await p.click("#copyMD");
  assert.deepEqual(await p.evaluate(() => window.writes), [
    url,
    "[回放工具调用](" + url + ")",
  ]);
  await p.goto(url);
  await p.waitForSelector("#title:text('来自链接')");
  assert.equal(await p.innerText("#peak b"), "3");
  assert.equal(await p.innerText("#parallel b"), "0.003s");
  assert.equal(await p.locator(".event").count(), 4);
  assert.equal(await p.inputValue("#linkText"), "");
  await p.click("#lang");
  assert.equal(p.url(), url.replace("#zh", "#en"));
  await p.reload();
  assert.match(await p.innerText("#title"), /Shared replay/);
  await load(second);
  await p.waitForSelector("#title:text('Claude Code')");
  assert.equal(p.url(), toolsURL + "#en/open");
  await p.click("#linkLabel");
  await p.waitForSelector("#linkOutput");
  assert.equal(
    await p.inputValue("#linkText"),
    toolsURL + "#en/v1/0.3-0-1.1-0-4.end",
  );
  await p.click("#reset");
  assert.equal(await p.inputValue("#linkText"), "");
  assert.equal(await p.innerText("#linkRows"), "");
  assert(await p.isHidden("#linkBox"));
});

test("Partial and invalid replay links show no sample and oversized sessions stay intact", async (t) => {
  const p = await hostedPlayer(t);
  for (const path of [
    "0.1-0-8",
    "0.1-1-2.end",
    "0.1-0-5.2-3-2.end",
    "0.5-0-3.end",
    "0.1-0-3.2-0-1.end",
    "0.2-0-8.end.more",
    "0" + ".1-0-7".repeat(300) + ".end",
  ]) {
    await p.goto(toolsURL + "#en/v1/" + path);
    await p.reload();
    assert.match(await p.innerText("#status"), /Invalid or incomplete/);
    assert(await p.isHidden("#transport"));
    assert.equal(await p.locator(".event").count(), 0);
  }
  await p.click("#recording");
  assert.equal(p.url(), toolsURL + "#en");
  await p.click("#linkLabel");
  await p.waitForSelector("#linkOutput");
  const spans = Array.from({ length: 300 }, (_, i) => ({
    g: i % 5,
    a: i,
    b: i + 1,
  }));
  const svg = "<svg >" + encodeReplay({ skipped: 0, spans }) + "</svg>";
  await p.setInputFiles("#pick", {
    name: "record.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(svg),
  });
  await p.waitForSelector("#title:text('300 tool calls')");
  assert.equal(await p.inputValue("#linkText"), "");
  await p.click("#linkLabel");
  await p.waitForSelector("#linkNotice:text('1,800')");
  assert(await p.isHidden("#copyLink"));
  assert.equal(await p.locator(".event").count(), 300);
  await p.click("#share summary");
  await p.click("#portable");
  assert.equal((await p.textContent("#rows")).split("\n").length, 300);
});

async function downloadMotionKit(page) {
  const download = page.waitForEvent("download");
  await page.click("#kitSave");
  const file = await download;
  assert.equal(file.suggestedFilename(), "pixel-crew-motion.zip");
  const zip = readFileSync(await file.path());
  assert(!zip.includes(secret));
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length - 12), 3);
  let offset = 0;
  const contents = [];
  for (const name of [
    "pixel-crew-motion.svg",
    "pixel-crew-motion-still.svg",
    "embed.md",
  ]) {
    assert.equal(zip.readUInt32LE(offset), 0x04034b50);
    assert.equal(zip.readUInt16LE(offset + 8), 0);
    const start = offset + 30 + zip.readUInt16LE(offset + 26);
    assert.equal(zip.toString("utf8", offset + 30, start), name);
    const end = start + zip.readUInt32LE(offset + 18);
    contents.push(zip.toString("utf8", start, end));
    offset = end;
  }
  assert.equal(offset, zip.readUInt32LE(zip.length - 6));
  const [animation, still, md] = contents;
  assert.equal(still, animation.replace(/<style>[^]*?<\/style>/, ""));
  assert.equal(md, await page.inputValue("#kitMarkdown"));
  assert.ok(
    md.includes(
      'media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-motion-still.svg"',
    ),
  );
  assert.ok(md.includes('<img src="pixel-crew-motion.svg"'));
  return { trace: parseReplay(animation), md };
}

test("README ZIP pairs the public animation with a motion-free still and a playable link", async (t) => {
  const p = await hostedPlayer(t, 320);
  for (const lang of ["zh", "en"]) {
    const url = toolsURL + "#" + lang + "/readme";
    const md = readFileSync(
      lang === "zh" ? "README.zh-CN.md" : "README.md",
      "utf8",
    );
    assert.ok(md.includes("](" + url + ")"));
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.goto(url);
    await p.locator("#kitImage").waitFor();
    assert.equal(
      await p.innerText("#kitCaption"),
      "pixel-crew-motion-still.svg",
    );
    assert(
      await p
        .locator("#kit")
        .evaluate((node) => node.scrollWidth <= node.clientWidth),
    );
    await p.click("#kitView");
    await p.locator("#kitImage").evaluate((img) => img.decode());
    assert.equal(await p.innerText("#kitCaption"), "pixel-crew-motion.svg");
    const kit = await downloadMotionKit(p);
    assert.deepEqual(
      kit.trace,
      parseReplay(readFileSync("docs/tool-motion.svg", "utf8")),
    );
    const urlFromPicture = kit.md.match(
      /^\[<picture>.*<\/picture>\]\(([^)]+)\)/,
    )[1];
    assert.ok(urlFromPicture.startsWith(toolsURL + "#" + lang + "/v1/"));
    await p.goto(urlFromPicture);
    await p.locator("#kit").waitFor({ state: "hidden" });
    assert.equal(await p.innerText("#peak b"), "3");
    assert.equal(await p.innerText("#parallel b"), "0.051s");
  }
});

test("README ZIP keeps every desk, makes custom links opt-in and preserves long sessions", async (t) => {
  const p = await hostedPlayer(t);
  await p.goto(toolsURL + "#en/readme");
  const file = async (raw, name) =>
    p.setInputFiles("#kitFile", {
      name: secret + name,
      mimeType: "text/plain",
      buffer: Buffer.from(raw),
    });
  await file(log, ".jsonl");
  await p.locator("#kitOrigin:text('Codex CLI')").waitFor();
  assert.equal(p.url(), toolsURL + "#en/open");
  assert.equal(await p.isChecked("#kitLink"), false);
  assert.doesNotMatch(await p.inputValue("#kitMarkdown"), /\/v1\//);
  await p.keyboard.press("Escape");
  assert.equal(await p.inputValue("#kitMarkdown"), "");
  await p.locator(".desk").first().click();
  await p.click("#makeKit");
  await p.check("#kitLink");
  await p.click("#kitInspect summary");
  assert.equal((await p.innerText("#kitRows")).split("\n").length, 5);
  const kit = await downloadMotionKit(p);
  assert.deepEqual(kit.trace.spans, (await parseLog(log)).spans);
  assert.equal(kit.trace.skipped, 1);
  assert.ok(kit.md.includes(toolsURL + "#en/v1/1.0-0-8.0-2-4.2-3-5.4-8-8.end"));
  await p.click("#kitCopy");
  assert.deepEqual(await p.evaluate(() => window.writes), [kit.md]);
  await file(second, ".jsonl");
  await p.locator("#kitOrigin:text('Claude Code')").waitFor();
  assert.equal(await p.isChecked("#kitLink"), false);
  assert.deepEqual(
    (await downloadMotionKit(p)).trace.spans,
    (await parseLog(second)).spans,
  );
  const spans = Array.from({ length: 300 }, (_, i) => ({
    g: i % 5,
    a: i,
    b: i + 1,
  }));
  await file("<svg >" + encodeReplay({ skipped: 0, spans }) + "</svg>", ".svg");
  await p.locator("#kitLabel:text('1,800')").waitFor();
  assert(await p.isDisabled("#kitLink"));
  const long = await downloadMotionKit(p);
  assert.deepEqual(long.trace.spans, spans);
  assert(!long.md.includes("/v1/"));
  assert(long.md.includes(toolsURL + "#en/open"));
  await p.click("#kitClose");
  await p.click("#reset");
  assert(await p.isHidden("#makeKit"));
  assert.equal(await p.textContent("#kitRows"), "");
});

async function office(t, locale = "en-US") {
  const { sessionsPage } = await import("../lib/sessions.mjs");
  const dir = mkdtempSync(join(tmpdir(), "crew-desks-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const path = join(dir, "sessions.html");
  writeFileSync(path, sessionsPage());
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    offline: true,
    locale,
    viewport: { width: 320, height: 800 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) errors.push(r.url());
  });
  await page.goto(pathToFileURL(path).href);
  const counts = (paired, waiting) =>
    page.waitForFunction(
      ([a, b]) =>
        document.querySelector("#paired").textContent === String(a) &&
        document.querySelector("#waiting").textContent === String(b),
      [paired, waiting],
      { timeout: 15000 },
    );
  return { dir, page, counts, errors };
}

test("desk photos export only selected counts and link to the empty office by opt-in", async (t) => {
  const { page: p, counts, errors } = await office(t);
  const file = (str, name = secret) => ({
    name: name + ".jsonl",
    mimeType: "application/json",
    buffer: Buffer.from(str),
  });
  const md = () => p.inputValue("#photoMarkdown");
  const png = async () => {
    const download = p.waitForEvent("download");
    await p.click("#photoSave");
    const image = await download;
    assert.equal(image.suggestedFilename(), "pixel-crew.png");
    return readFileSync(await image.path());
  };
  assert.equal(await p.getAttribute("#home", "href"), null);
  assert(await p.isHidden("#photo"));
  await p.setInputFiles("#files", [
    file(text(codex(0, 1, "Read"), codex(42, 1))),
    file(secret),
    file(text(codex(12, 1, "exec_command"))),
  ]);
  await counts(1, 1);
  await p.locator(".seat").first().click();
  await p.click("#photo");
  assert.equal(await p.locator("#photoChoices input").count(), 2);
  assert.equal(await p.locator("#photoChoices :checked").count(), 1);
  const first =
    "![Pixel Crew · Desk A · 1 paired · 0 unanswered](pixel-crew.png)";
  assert.equal(await md(), first);
  const a = await png();
  assert.equal(a.readUInt32BE(16), 1200);
  assert.equal(a.readUInt32BE(20), 584);
  assert(!a.includes(secret));
  const choices = p.locator("#photoChoices input");
  await choices.first().uncheck();
  assert(await p.isHidden("#photoExport"));
  assert.equal(await md(), "");
  assert.equal(await p.getAttribute("#photoPreview", "aria-label"), null);
  await choices.last().check();
  await p.check("#photoLink");
  assert.equal(
    await md(),
    "[![Pixel Crew · Desk C · 0 paired · 1 unanswered](pixel-crew.png)](https://bingguanqi.github.io/pixel-crew/sessions.html#en)",
  );
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await p.click("#photoCopy");
  await p.locator('#photoStatus:text("Copy manually")').waitFor();
  assert.equal(await p.evaluate(() => getSelection().toString()), await md());
  await p.click("#photoClose");
  assert.equal(await md(), "");
  await p.click("#clear");
  await counts(0, 0);
  // Different provider, path, tool, id, arguments, output and duration. Same pixels.
  const other = text(
    claude(100, "assistant", [
      {
        type: "tool_use",
        id: "different",
        name: "Bash",
        input: { command: "echo hello" },
      },
    ]),
    claude(900, "user", [
      { type: "tool_result", tool_use_id: "different", content: "hello" },
    ]),
  );
  await p.setInputFiles("#files", file(other, "second"));
  await counts(1, 0);
  await p.click("#photo");
  assert(!(await p.isChecked("#photoLink")));
  assert.equal(await md(), first);
  assert((await png()).equals(a));
  await p.keyboard.press("Escape");
  assert.equal(await md(), "");
  assert.deepEqual(errors, []);
});

test("session office follows two independent files, freezes one and discards stale counts on truncation", async (t) => {
  const { dir, page: p, counts, errors } = await office(t);
  const a = join(dir, secret + "1.jsonl"),
    b = join(dir, secret + "2.jsonl");
  const c = await p.context().newCDPSession(p);
  async function drop(files) {
    const zone = p.locator("#floor");
    await zone.scrollIntoViewIfNeeded();
    const { x, y } = await zone.boundingBox();
    for (const type of ["dragEnter", "dragOver", "drop"])
      await c.send("Input.dispatchDragEvent", {
        type,
        x: x + 30,
        y: y + 30,
        data: { items: [], files, dragOperationsMask: 1 },
      });
  }
  writeFileSync(a, text(codex(0, 1, "exec_command")) + "\n{");
  writeFileSync(
    b,
    text(
      claude(1, "assistant", [
        { type: "tool_use", id: secret + 1, name: "Read" },
      ]),
    ),
  );
  await drop([a, b]);
  await counts(0, 2);
  assert.match(await p.innerText("#detail"), /Last line/);
  await drop([a]);
  await p.locator("#note").filter({ hasText: "Already following" }).waitFor();
  assert.equal(await p.innerText("#used"), "2/4");
  await p.click("#photo");
  const before = await p.inputValue("#photoMarkdown");
  assert.match(before, /Desk A · 0 paired · 1 unanswered/);
  appendFileSync(a, text(codex(81, 1)).slice(1) + "\n");
  await counts(1, 1);
  assert.equal(await p.inputValue("#photoMarkdown"), before);
  await p.keyboard.press("Escape");
  await p.click("#photo");
  assert.match(
    await p.inputValue("#photoMarkdown"),
    /Desk A · 1 paired · 0 unanswered/,
  );
  await p.click("#photoClose");
  assert.match(await p.innerText("#detail"), /81 ms/);
  await p.click("#stop");
  appendFileSync(a, text(codex(100, 2, "Read")));
  appendFileSync(
    b,
    "\n" +
      text(
        claude(61, "user", [
          { type: "tool_result", tool_use_id: secret + 1, content: secret },
        ]),
      ),
  );
  await counts(2, 0);
  assert.match(await p.innerText("#detail"), /Frozen/);
  await p.locator(".seat").nth(1).click();
  assert.match(await p.innerText("#detail"), /60 ms/);
  writeFileSync(b, "");
  await counts(1, 0);
  assert.match(await p.innerText("#detail"), /shrank/);
  assert(!(await p.content()).includes(secret));
  await p.click("#remove");
  assert.equal(await p.innerText("#used"), "1/4");
  await p.click("#clear");
  await counts(0, 0);
  assert.deepEqual(errors, []);
});

test("snapshot desks handle invalid input, full capacity and switching language without showing file data", async (t) => {
  const { page: p, counts, errors } = await office(t, "zh-CN");
  const file = (str) => ({
    name: secret + ".jsonl",
    mimeType: "application/json",
    buffer: Buffer.from(str),
  });
  const files = [
    file(text(codex(1, 1, "apply_patch"), codex(6, 1))),
    file(text(codex(1, 1, "Read"))),
    file(secret + "\n"),
    file(text(codex(2, 1, "Read"), codex(3, 1, "Read"))),
  ];
  await p.setInputFiles("#files", [...files, files[0]]);
  assert.equal(await p.innerText("#used"), "0/4");
  assert.match(await p.innerText("#note"), /空位不足/);
  await p.setInputFiles("#files", files);
  await counts(1, 1);
  assert.equal(await p.isDisabled("#open"), true);
  await p.locator(".seat").nth(2).click();
  await p.locator("#detail").filter({ hasText: "格式异常" }).waitFor();
  await p.click("#language");
  await p.locator(".seat").nth(3).click();
  await p.locator("#detail").filter({ hasText: "Duplicate request" }).waitFor();
  assert(!(await p.content()).includes(secret));
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  await counts(0, 0);
  assert.equal(await p.innerText("#used"), "0/4");
  assert.deepEqual(errors, []);
});
