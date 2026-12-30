import { motionGroups } from "./motion.mjs";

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

// A desk can have two requests in flight. Count requests by identity,
// not by group. A boundary has no duration, so touching calls never overlap.
function aloneTimes(spans) {
  const events = [];
  for (const span of spans) {
    if (span.a === span.b) continue;
    events.push([span.a, span, true], [span.b, span, false]);
  }
  events.sort((x, y) => x[0] - y[0]);
  const alone = new Map(),
    active = new Set();
  let last = 0;
  for (const [time, span, opening] of events) {
    if (time > last && active.size === 1) {
      const [only] = active;
      alone.set(only, (alone.get(only) ?? 0) + (time - last));
    }
    if (opening) active.add(span);
    else active.delete(span);
    last = time;
  }
  return alone;
}

export function report({ spans, elapsed, skipped, peak, at, overlap }) {
  const labels = motionGroups(true);
  const longest = spans.reduce((x, y) => (x.b - x.a >= y.b - y.a ? x : y));
  const groups = {};
  const alone = aloneTimes(spans);
  const pendingMs = coverage(spans);
  for (const [index, label] of labels.entries()) {
    const calls = spans.filter((s) => s.g === index);
    if (calls.length)
      groups[label] = {
        calls: calls.length,
        coveredMs: coverage(calls),
        aloneMs: calls.reduce((sum, s) => sum + (alone.get(s) ?? 0), 0),
      };
  }
  return {
    calls: spans.length,
    excludedRecords: skipped,
    windowMs: elapsed,
    pendingMs,
    gapMs: elapsed - pendingMs,
    aloneMs: pendingMs - overlap,
    overlapMs: overlap,
    peakPending: peak,
    firstPeakMs: peak ? at : null,
    longestWait: {
      group: labels[longest.g],
      startMs: longest.a,
      durationMs: longest.b - longest.a,
      aloneMs: alone.get(longest) ?? 0,
    },
    groups,
  };
}
