import test from "node:test";
import assert from "node:assert/strict";
import { callsAt, replayPlan } from "../public/replay.js";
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
