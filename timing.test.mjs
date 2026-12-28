import test from "node:test";
import assert from "node:assert/strict";
import { timing } from "./public/timing.js";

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
      calls: job.calls
        .toReversed()
        .map((c) => ({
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
