import { readFile, writeFile } from "node:fs/promises";
import { load } from "./input.mjs";
import { motionCard, motionFile, motionGroups } from "./motion.mjs";
import { parseReplay } from "./parse.mjs";

// The parser returns calls ordered by start time. Merge them before
// measuring coverage, both across all desks and within each group.
function coverage(spans) {
  let end = 0,
    total = 0;
  for (const { a, b } of spans) {
    if (b <= end) continue;
    total += b - Math.max(end, a);
    end = b;
  }
  return total;
}

function report({ spans, elapsed, skipped, peak, at, overlap }) {
  const labels = motionGroups(true);
  const longest = spans.reduce((x, y) => (x.b - x.a >= y.b - y.a ? x : y));
  const groups = {};
  for (const [index, label] of labels.entries()) {
    const calls = spans.filter((s) => s.g === index);
    if (calls.length)
      groups[label] = { calls: calls.length, coveredMs: coverage(calls) };
  }
  return {
    calls: spans.length,
    excludedRecords: skipped,
    windowMs: elapsed,
    pendingMs: coverage(spans),
    overlapMs: overlap,
    peakPending: peak,
    firstPeakMs: peak ? at : null,
    longestWait: {
      group: labels[longest.g],
      startMs: longest.a,
      durationMs: longest.b - longest.a,
    },
    groups,
  };
}

function fail(error) {
  process.exitCode = 1;
  console.error(JSON.stringify({ error }));
}

async function run(args) {
  const animate = args.includes("--animate");
  const inputs = args.filter((arg) => arg !== "--zh" && arg !== "--animate");
  const [path] = inputs;
  const example = path === "--example";
  if (
    inputs.length !== 1 ||
    (!example && (path.startsWith("-") || !/\.(svg|jsonl)$/i.test(path)))
  ) {
    return fail("Expected [--animate] [--zh] FILE.jsonl|FILE.svg|--example");
  }
  let art;
  if (animate || example) {
    art = JSON.parse(
      await readFile(new URL("../assets/office.json", import.meta.url), "utf8"),
    );
  }
  const data = example
    ? parseReplay(
        '<svg xmlns="http://www.w3.org/2000/svg"><metadata id="pixel-crew-tools-v1">' +
          JSON.stringify(art.example) +
          "</metadata></svg>",
      )
    : await load(path).catch(() => ({ error: "read" }));
  if (data.error) return fail(data.error);
  const result = report(data);
  if (example) result.example = true;
  if (animate) {
    const image = motionCard(data, art, !args.includes("--zh"));
    try {
      await writeFile(motionFile, image.svg, { flag: "wx", mode: 0o600 });
    } catch (error) {
      return fail(error.code === "EEXIST" ? "exists" : "write");
    }
    result.file = motionFile;
  }
  console.log(JSON.stringify(result));
}

await run(process.argv.slice(2)).catch(() => fail("installation"));
