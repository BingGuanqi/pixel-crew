import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  callsAt,
  replayPlan,
  timingMarkdown,
  replayStops,
  replayWindow,
} from "../public/replay.js";
import { timing, replayDuration } from "../public/timing.js";

test("A handoff uses wall time, not a sum of pairwise overlaps", () => {
  const job = {
    startedAt: 0,
    deliveredAt: 62567,
    calls: [
      [0, 2, 14141],
      [2, 14147, 47824],
      [1, 14144, 47825],
      [0, 47826, 62565],
    ].map(([i, start, end]) => ({ i, start, end })),
  };
  const trace = timing(job);
  assert.deepEqual(trace, {
    count: 4,
    elapsed: 62567,
    overlap: 33677,
    rows: [
      [
        [2, 14141],
        [47826, 62565],
      ],
      [[14144, 47825]],
      [[14147, 47824]],
    ],
  });
  for (const [file, english] of [
    ["README.md", true],
    ["README.zh-CN.md", false],
  ]) {
    const md = timingMarkdown(trace, english);
    const readme = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
    assert(
      readme.includes(md),
      file + " handoff differs from the exported report",
    );
    assert.match(md, /\| B1 \| 14\.144 \| 47\.825 \| 33\.681 \|/);
    assert.match(md, /\| A2 \| 47\.826 \| 62\.565 \| 14\.739 \|/);
  }
  const shift = 1000000000000;
  assert.deepEqual(
    timing({
      startedAt: shift,
      deliveredAt: shift + 62567,
      goal: "private",
      team: [{ name: "private" }],
      calls: job.calls.toReversed().map((c) => ({
        ...c,
        start: c.start + shift,
        end: c.end + shift,
        channel: "private",
        model: "private",
      })),
    }),
    trace,
  );
  job.calls.push({ i: 3, start: 14150, end: 20000 });
  assert.equal(timing(job).overlap, 33677);
  job.calls.push({ i: 3, start: 20000, end: 48000 });
  assert.equal(timing(job).overlap, 33678 + 174);
});

test("Skip missing, partial or inconsistent receipts", () => {
  const base = {
    startedAt: 10,
    deliveredAt: 100,
    calls: [{ i: 0, start: 11, end: 50 }],
  };
  assert.equal(timing(base).overlap, 0);
  for (const calls of [
    undefined,
    [],
    [{ i: 0, start: 10, end: 150 }],
    [{ i: 1, start: 9, end: 30 }],
    [{ i: 0, start: 50, end: 10 }],
    [...base.calls, ...base.calls],
  ])
    assert.equal(timing({ ...base, calls }), null);
  assert.equal(timing({ ...base, deliveredAt: undefined }), null);
});

test("Replay jumps to the first busiest instant and longest individual call", () => {
  const trace = timing({
    startedAt: 100,
    deliveredAt: 170,
    calls: [
      [4, 125, 150],
      [2, 115, 145],
      [0, 100, 115],
      [0, 115, 132],
      [3, 132, 140],
      [0, 150, 165],
      [1, 150, 150],
    ].map(([i, start, end]) => ({ i, start, end })),
  });
  const { peak, atPeak, calls, longest } = replayPlan(trace);
  assert.equal(peak, 3);
  assert.equal(atPeak, 25);
  assert.equal(trace.overlap, 30);
  assert.deepEqual(longest, {
    lane: 2,
    index: 0,
    start: 15,
    end: 45,
    duration: 30,
  });
  assert.deepEqual(
    callsAt(calls, 15).map((c) => [c.lane, c.index]),
    [
      [0, 1],
      [2, 0],
    ],
  );
  assert.deepEqual(
    callsAt(calls, 32).map((c) => c.lane),
    [2, 4, 3],
  );
  assert.deepEqual(
    callsAt(calls, 50).map((c) => c.lane),
    [0],
  );
  assert.deepEqual(callsAt(calls, 65), []);
  assert.equal(replayDuration(trace.elapsed), 6000);
  assert.equal(replayDuration(10000), 10000);
  assert.equal(replayDuration(62567), 15000);
});
test("Touching calls have no overlap and equal durations use the first one", () => {
  const trace = timing({
    startedAt: 0,
    deliveredAt: 100,
    calls: [
      { i: 3, start: 25, end: 50 },
      { i: 1, start: 0, end: 25 },
    ],
  });
  const plan = replayPlan(trace);
  assert.equal(plan.peak, 1);
  assert.equal(plan.longest.start, 0);
  assert.equal(trace.overlap, 0);
  assert.equal(timing({ startedAt: 0, deliveredAt: 9, calls: [null] }), null);
});

test("Markdown distinguishes full, partial and empty intervals without inventing parallel time", () => {
  const job = {
    startedAt: 0,
    deliveredAt: 48,
    calls: [
      { i: 3, start: 1, end: 2 },
      { i: 1, start: 0, end: 1 },
      { i: 3, start: 2, end: 3 },
      { i: 3, start: 3, end: 4 },
      { i: 0, start: 4, end: 4 },
    ],
  };
  const md = timingMarkdown(timing(job), true);
  assert.match(md, /0\.000 s in parallel/);
  assert.ok(md.includes("A  " + ".".repeat(24)));
  assert.ok(md.includes("B  +" + ".".repeat(23)));
  assert.ok(md.includes("C  +#" + ".".repeat(22)));
  assert.match(md, /\| A1 \| 0\.004 \| 0\.004 \| 0\.000 \|/);
  assert.ok(md.indexOf("| B1 |") < md.indexOf("| C1 |"));
});

test("Markdown contains no identifiers, wall times or free text even for one call", () => {
  const job = {
    startedAt: 1700000000000,
    deliveredAt: 1700000000001,
    goal: "private",
    team: [{ name: "private" }],
    evidence: [{ value: "private" }],
    review: { result: "private" },
    calls: [
      {
        i: 4,
        start: 1700000000000,
        end: 1700000000001,
        model: "private",
        channel: "private",
      },
    ],
  };
  const trace = timing(job);
  for (const english of [true, false]) {
    const md = timingMarkdown(trace, english);
    assert.doesNotMatch(md, /1700000000|private|https?:|@|!\[/);
    assert.ok(md.includes("A  " + "#".repeat(24)));
    assert.ok(md.includes("| A1 | 0.000 | 0.001 | 0.001 |"));
    assert.ok(md.includes(english ? "1 model call ·" : "1 次模型调用"));
  }
});

test("Step through a one-millisecond handoff in either direction", () => {
  const calls = [
    { start: 2, end: 14141 },
    { start: 14144, end: 47825 },
    { start: 14147, end: 47824 },
    { start: 47826, end: 62565 },
  ];
  const stops = replayStops(calls, 62567);
  assert.deepEqual(
    stops,
    [0, 2, 14141, 14144, 14147, 47824, 47825, 47826, 62565, 62567],
  );
  let cursor = 0;
  for (const at of stops.slice(1)) {
    const next = replayWindow(stops, cursor).next;
    assert.equal(next, at);
    assert.equal(replayWindow(stops, next).previous, cursor);
    cursor = next;
  }
  assert.equal(replayWindow(stops, 0).previous, undefined);
  assert.equal(replayWindow(stops, cursor).next, undefined);
  assert.deepEqual(replayWindow(stops, 15000), {
    start: 14147,
    end: 47824,
    previous: 14147,
    next: 47824,
  });
  assert.deepEqual(replayWindow(stops, 47824), {
    start: 47824,
    end: 47825,
    previous: 14147,
    next: 47825,
  });
  assert.deepEqual(callsAt(calls, 47824), [calls[1]]);
  assert.deepEqual(callsAt(calls, 47825), []);
});

test("Simultaneous starts, ends and zero-duration receipts share one stop", () => {
  const calls = [
    { start: 7, end: 12 },
    { start: 7, end: 7 },
    { start: 0, end: 7 },
    { start: 0, end: 7 },
  ];
  const stops = replayStops(calls, 12);
  assert.deepEqual(stops, [0, 7, 12]);
  assert.deepEqual(callsAt(calls, 7), [calls[0]]);
  assert.deepEqual(replayWindow(stops, 12), {
    start: 12,
    end: 12,
    previous: 7,
    next: undefined,
  });
  assert.deepEqual(replayStops([{ start: 0, end: 0 }], 1), [0, 1]);
});

test("Two agents hand off to two others without a four-agent spike", () => {
  // Deliberately list starts before ends at the shared boundary.
  const trace = timing({
    startedAt: 0,
    deliveredAt: 50,
    calls: [
      { i: 2, start: 25, end: 50 },
      { i: 3, start: 25, end: 50 },
      { i: 0, start: 0, end: 25 },
      { i: 1, start: 0, end: 25 },
    ],
  });
  const { calls, peak, atPeak } = replayPlan(trace);
  const active = (ms) => callsAt(calls, ms).map((call) => call.lane);
  assert.deepEqual(active(24), [0, 1]);
  assert.deepEqual(active(25), [2, 3]);
  assert.deepEqual(active(50), []);
  assert.equal(peak, 2);
  assert.equal(atPeak, 0);
  assert.equal(trace.overlap, 50);
  assert.deepEqual(replayStops(calls, trace.elapsed), [0, 25, 50]);
});
