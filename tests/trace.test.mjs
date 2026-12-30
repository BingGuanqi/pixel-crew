import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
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
  assert.match(receipt, /tools-v1\.1\.0/);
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
