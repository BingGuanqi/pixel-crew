import test from "node:test";
import assert from "node:assert/strict";
import { deliveryHistory, revisionDiff } from "../public/revision.js";

function compare(before, after, fields = {}) {
  const old = {
    id: "a",
    status: "returned",
    review: { result: before },
    rework: "b",
  };
  const job = {
    id: "b",
    status: "review",
    parent: "a",
    review: { result: after },
    ...fields,
  };
  return revisionDiff(job, [old, job]);
}

test("Compare the full previous delivery, even when the model received a prefix", () => {
  const prefix = "A".repeat(8000);
  const diff = compare(prefix + "\nold", prefix + "\nnew", {
    previous: prefix,
  });
  assert.equal(diff.shortened, true);
  assert.deepEqual(diff.rows.slice(1), [
    ["removed", "old"],
    ["added", "new"],
  ]);
  assert.equal(diff.removed, 1);
  assert.equal(diff.added, 1);
});

test("Diff rows reconstruct both deliveries, including blank and repeated lines", () => {
  for (const [before, after] of [
    ["aa\naa\nbb", "aa\nbb\naa"],
    ["\n1\n2\n", "\n1\n3"],
    ["x", "x\n"],
    ["甲\n乙", "甲\n 丙\n乙"],
    ["only", "other"],
    [" a", "a "],
  ]) {
    const diff = compare(before, after);
    const omit = (kind) =>
      diff.rows
        .filter(([k]) => k !== kind)
        .map(([, v]) => v)
        .join("\n");
    assert.equal(omit("added"), before);
    assert.equal(omit("removed"), after);
    assert.equal(diff.rows.filter(([k]) => k === "added").length, diff.added);
    assert.equal(
      diff.rows.filter(([k]) => k === "removed").length,
      diff.removed,
    );
  }
});

test("Do not infer changes for drafts, unrelated jobs or oversized output", () => {
  assert.equal(compare("a", "b", { status: "running" }), null);
  assert.equal(compare("a", "b", { status: "failed" }), null);
  assert.equal(compare("a", "b", { parent: undefined }), null);
  assert.equal(compare("a", "b", { id: "different" }).state, "missing");
  assert.equal(compare("a", "b", { parent: "lost" }).state, "missing");
  assert.equal(compare("a", "a").state, "same");
  assert.equal(compare("a\r\nb", "a\nb").state, "endings");
  assert.equal(compare("a\n".repeat(1300), "a").state, "large");
  assert.equal(compare("x".repeat(120001), "y").state, "large");
});

test("Walk reciprocal revisions from any version, including unfinished work", () => {
  const a = {
    id: "a",
    rework: "b",
    goal: "report",
    status: "returned",
    review: { result: "original" },
  };
  const b = {
    ...a,
    id: "b",
    parent: "a",
    rework: "c",
    review: { result: "edited" },
  };
  const c = { id: "c", parent: "b", status: "failed" };
  const jobs = [b, { ...a, id: "other" }, c, a];
  for (const item of [a, b, c])
    assert.deepEqual(deliveryHistory(item, jobs), [a, b, c]);
  assert.equal(revisionDiff(c, jobs, true), null);
  Object.assign(c, {
    status: "complete",
    previous: "orig",
    review: { result: "edited" },
  });
  assert.equal(revisionDiff(c, jobs).state, "same");
  const diff = revisionDiff(c, jobs, true);
  assert.equal(diff.shortened, false);
  assert.deepEqual(diff.rows, [
    ["removed", "original"],
    ["added", "edited"],
  ]);
});

test("Gaps, one-way links, duplicate IDs and cycles cannot supply a baseline", () => {
  const a = {
    id: "a",
    rework: "b",
    status: "returned",
    review: { result: "original" },
  };
  const b = {
    id: "b",
    parent: "a",
    status: "review",
    review: { result: "new" },
  };
  for (const jobs of [
    [b],
    [b, { ...a, rework: "other" }],
    [a, b, { ...a }],
    [
      { ...a, parent: "b" },
      { ...b, rework: "a" },
    ],
  ]) {
    const job = jobs.find((j) => j.id === "b");
    assert.equal(deliveryHistory(job, jobs), null);
    assert.equal(revisionDiff(job, jobs, true).state, "missing");
  }
});
