import test from "node:test";
import { report } from "../tools/trace/pixel-crew-replay/scripts/waits.mjs";
import { parseLog } from "../tools/trace/pixel-crew-replay/scripts/parse.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const skill = "tools/trace/pixel-crew-replay";
const image = "pixel-crew-motion.svg";
const marker = "private-input-never-print";
function install(t) {
  const dir = mkdtempSync(join(tmpdir(), "crew replay "));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 3 }));
  const installed = join(dir, "pixel-crew-replay");
  cpSync(skill, installed, { recursive: true });
  function run(...args) {
    const result = spawnSync(
      process.execPath,
      [join(installed, "scripts", "replay.mjs"), ...args],
      { cwd: dir, encoding: "utf8" },
    );
    assert.ifError(result.error);
    assert(
      ![result.stdout, result.stderr].some((text) => text.includes(marker)),
    );
    const report = JSON.parse(result.stdout || result.stderr);
    assert.equal(result.status, report.error ? 1 : 0);
    return report;
  }
  return { dir, run };
}

test("The installed skill measures the published recording and regenerates the README animation", (t) => {
  const { dir, run } = install(t);
  const sample = run("--example");
  assert.deepEqual(sample, {
    example: true,
    calls: 7,
    excludedRecords: 0,
    windowMs: 106,
    pendingMs: 90,
    aloneMs: 39,
    gapMs: 16,
    overlapMs: 51,
    peakPending: 3,
    firstPeakMs: 13,
    longestWait: { group: "Search", startMs: 5, durationMs: 36, aloneMs: 0 },
    groups: {
      Shell: { calls: 1, coveredMs: 31, aloneMs: 23 },
      Read: { calls: 3, coveredMs: 49, aloneMs: 5 },
      Search: { calls: 3, coveredMs: 54, aloneMs: 11 },
    },
  });
  assert.deepEqual(readdirSync(dir), ["pixel-crew-replay"]);
  assert.deepEqual(run("--animate", "--example"), { ...sample, file: image });
  const expected = readFileSync("docs/tool-motion.svg", "utf8")
    .trim()
    .replaceAll("\r\n", "\n");
  assert.equal(readFileSync(join(dir, image), "utf8").trim(), expected);
  const { example, ...timing } = sample;
  assert.deepEqual(run(image), timing);
  assert.equal(run("--animate", "--zh", image).error, "exists");
  assert.equal(readFileSync(join(dir, image), "utf8").trim(), expected);
});

const timestamp = (ms) => new Date(1700000000000 + ms).toISOString();
function codex(ms, id, output = false) {
  return {
    type: "response_item",
    timestamp: timestamp(ms),
    payload: {
      type: output ? "function_call_output" : "function_call",
      call_id: marker + id,
      name: "exec_command",
      arguments: marker,
      output: marker,
    },
  };
}
function record(dir, events) {
  const file = marker + " with spaces.jsonl";
  writeFileSync(
    join(dir, file),
    events.map((e) => JSON.stringify(e)).join("\n"),
  );
  return file;
}
test("Summaries merge nested waits and exclude gaps and unmatched records without exposing log data", (t) => {
  const { dir, run } = install(t);
  const file = record(dir, [
    codex(0, 1),
    codex(2, 2),
    codex(5, 2, true),
    codex(10, 1, true),
    codex(16, 3),
    codex(19, 3, true),
    codex(30, 4),
  ]);
  const result = run("--animate", "--zh", file);
  assert.equal(result.excludedRecords, 1);
  assert.equal(result.windowMs, 19);
  assert.equal(result.pendingMs, 13);
  assert.equal(result.overlapMs, 3);
  assert.equal(result.longestWait.durationMs, 10);
  assert.equal(result.longestWait.aloneMs, 7);
  assert.equal(result.gapMs, 6);
  assert.deepEqual(result.groups, {
    Shell: { calls: 3, coveredMs: 13, aloneMs: 10 },
  });
  const svg = readFileSync(join(dir, image), "utf8");
  assert.match(svg, /终端/);
  assert(!svg.includes(marker));
  assert(!svg.includes("2023-11"));
  assert.equal(run(image).pendingMs, 13);
});

test("Instant Claude Code tool results keep zero elapsed time and no peak", (t) => {
  const { dir, run } = install(t);
  const file = record(dir, [
    {
      type: "assistant",
      timestamp: timestamp(0),
      message: { content: [{ type: "tool_use", name: marker, id: marker }] },
    },
    {
      type: "user",
      timestamp: timestamp(0),
      message: {
        content: [
          { type: "tool_result", tool_use_id: marker, content: marker },
        ],
      },
    },
  ]);
  const result = run(file);
  assert.equal(result.pendingMs, 0);
  assert.equal(result.peakPending, 0);
  assert.equal(result.firstPeakMs, null);
  assert.deepEqual(result.longestWait, {
    group: "Other",
    startMs: 0,
    durationMs: 0,
    aloneMs: 0,
  });
  assert.equal(run(file, file).error.startsWith("Expected"), true);
  writeFileSync(join(dir, file), marker);
  assert.equal(run("--animate", file).error, "invalid");
  assert.equal(run(marker + ".svg").error, "read");
  assert.equal(readdirSync(dir).length, 2);
});

test("The Claude Code catalog installs the same standalone replay skill", (t) => {
  const catalog = JSON.parse(
    readFileSync(".claude-plugin/marketplace.json", "utf8"),
  );
  const entry = catalog.plugins.find(
    ({ name }) => name === "pixel-crew-replay",
  );
  assert.equal(entry.source, "./" + skill);
  const plugin = join(entry.source, ".claude-plugin");
  const manifest = JSON.parse(
    readFileSync(join(plugin, "plugin.json"), "utf8"),
  );
  assert.equal(manifest.name, entry.name);
  assert.match(
    readFileSync(join(entry.source, "SKILL.md"), "utf8"),
    /^name: pixel-crew-replay\r?$/m,
  );
  for (const key of ["hooks", "mcpServers"]) {
    assert.equal(entry[key], undefined);
    assert.equal(manifest[key], undefined);
  }
  for (const readme of ["README.md", "README.zh-CN.md"]) {
    const guide = readFileSync(readme, "utf8");
    assert.ok(
      guide.includes(
        `claude plugin install ${entry.name} --marketplace BingGuanqi/pixel-crew`,
      ),
    );
    assert.ok(
      guide.includes(`claude plugin uninstall ${entry.name}@${catalog.name}`),
    );
  }
  const { run } = install(t);
  const example = run("--example");
  assert.equal(example.overlapMs, 51);
  assert.equal(example.longestWait.durationMs, 36);
});

test("Wait cards omit replay data and preserve both published examples", (t) => {
  const { dir, run } = install(t);
  const file = "pixel-crew-waits.svg";
  const target = join(dir, file);
  assert.match(run("--animate", "--card", "--example").error, /^Expected/);
  for (const lang of ["en", "zh"]) {
    const args = lang === "zh" ? ["--zh"] : [];
    const result = run("--card", ...args, "--example");
    assert.equal(result.file, file);
    assert.equal(run(file).error, "card");
    assert.equal(run("--card", "--example").error, "exists");
    const svg = readFileSync(target, "utf8");
    assert.equal(
      svg,
      readFileSync("docs/waits-" + lang + ".svg", "utf8")
        .trim()
        .replaceAll("\r\n", "\n"),
    );
    assert.doesNotMatch(
      svg,
      /metadata|href|<script|<animate|@keyframes|startMs|data:/i,
    );
    rmSync(target);
  }
  const input = record(dir, [codex(2, 1), codex(2, 1, true), codex(40, 2)]);
  run("--card", input);
  const still = readFileSync(target, "utf8");
  assert.match(still, /Excluded records · 1/);
  assert.doesNotMatch(still, /NaN|Infinity|2023-11|private-input|exec_command/);
});

test("Single-request totals match a millisecond count across groups and ties", async () => {
  // Permute request order, with simultaneous starts, adjacent boundaries,
  // requests nested inside longer ones and multiple calls to the same desk.
  for (let k = 0; k < 90; k++) {
    const events = [];
    for (let i = 0; i <= k % 14; i++) {
      const start = (7 * i + 3 * k) % 17;
      const name = ["Read", "exec_command", "Grep"][(i + k) % 3];
      events.push(
        { ...codex(start, i), payload: { ...codex(start, i).payload, name } },
        codex(start + ((11 * i + k) % 10), i, true),
      );
    }
    const data = await parseLog(
      events.map((e) => JSON.stringify(e)).join("\n"),
    );
    const result = report(data);
    const { spans } = data;
    const longest = spans.slice().sort((x, y) => y.b - y.a - (x.b - x.a))[0];
    const totals = { Shell: 0, Read: 0, Search: 0 };
    let gaps = 0,
      alone = 0,
      overlap = 0,
      onlyLongest = 0;
    for (let ms = 0; ms < data.elapsed; ms++) {
      const active = spans.filter((s) => s.a <= ms && ms < s.b);
      if (active.length === 0) gaps++;
      else if (active.length > 1) overlap++;
      else {
        alone++;
        if (active[0] === longest) onlyLongest++;
        totals[["Shell", "Read", null, "Search"][active[0].g]]++;
      }
    }
    assert.equal(result.gapMs, gaps);
    assert.equal(result.aloneMs, alone);
    assert.equal(result.overlapMs, overlap);
    assert.equal(result.pendingMs, alone + overlap);
    assert.equal(result.longestWait.aloneMs, onlyLongest);
    for (const [group, total] of Object.entries(totals))
      assert.equal(result.groups[group]?.aloneMs ?? 0, total);
  }
});
