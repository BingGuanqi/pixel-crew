import { timing } from "../../public/timing.js";
import {
  timingMarkdown,
  callsAt,
  replayPlan,
  replayStops,
} from "../../public/replay.js";

export const maxBytes = 65536;

// Accept only complete reports produced by Pixel Crew. Treat all input as
// plain text. Rebuilding the report also checks lane IDs, durations,
// ordering, totals and the 24-column chart, without interpreting HTML.
export function readReport(text) {
  if (text.length > maxBytes) return null;
  const raw = text.replaceAll("\r\n", "\n").trim();
  const title = raw.split("\n", 2)[1] || "";
  const match =
    /(?:· |交付用时 )(\d{1,9}\.\d{3})(?: s to delivery| 秒 · 并行)/.exec(title);
  if (!match) return null;
  const ms = (n) => Number(n.replace(".", ""));
  const calls = [];
  for (const [, letter, start, end] of raw.matchAll(
    /^\| ([A-E])\d+ \| (\d{1,9}\.\d{3}) \| (\d{1,9}\.\d{3}) \|/gm,
  )) {
    calls.push({
      i: letter.charCodeAt(0) - 65,
      start: ms(start),
      end: ms(end),
    });
    if (calls.length > 256) return null;
  }
  const trace = timing({ startedAt: 0, deliveredAt: ms(match[1]), calls });
  if (
    !trace ||
    timingMarkdown(trace, title.includes("to delivery")).trim() !== raw
  )
    return null;
  return trace;
}

// Partition wall time, counting each instant once regardless of team size.
// Track the first occurrence so even a one-millisecond gap is reachable.
export function occupancy(trace) {
  const { calls } = replayPlan(trace);
  const stops = replayStops(calls, trace.elapsed);
  const parts = Array.from({ length: 3 }, () => ({ total: 0, first: null }));
  for (let i = 1; i < stops.length; i++) {
    const t = stops[i - 1];
    const part = parts[Math.min(2, callsAt(calls, t).length)];
    part.total += stops[i] - t;
    part.first ??= t;
  }
  return parts;
}

// Each row contains sorted, non-overlapping calls. A pair's total is
// independent of every other pair, including during a three-way overlap.
export function pairs({ rows }) {
  const result = [];
  for (const [left, a] of rows.entries()) {
    for (let right = left + 1; right < rows.length; right++) {
      const b = rows[right];
      let i = 0,
        j = 0,
        total = 0,
        first;
      while (i < a.length && j < b.length) {
        const start = Math.max(a[i][0], b[j][0]);
        const end = Math.min(a[i][1], b[j][1]);
        if (end > start) {
          first ??= start;
          total += end - start;
        }
        if (a[i][1] < b[j][1]) i++;
        else j++;
      }
      if (total) result.push({ left, right, first, total });
    }
  }
  return result.sort((a, b) => b.total - a.total || a.first - b.first);
}
