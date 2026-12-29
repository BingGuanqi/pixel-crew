import test from "node:test";
import assert from "node:assert/strict";
import {
  captureManifest,
  approvedScripts,
  approvalConflict,
  latestApproval,
  nextApprovalOrder,
  compareApproved,
  changeReport,
} from "../lib/manifest.mjs";
const pkg = {
  name: "alpha",
  version: "1",
  scripts: { build: "old command", test: "keep" },
  dependencies: { lib: "^1" },
  devDependencies: { gone: "1" },
};
const initial = captureManifest(pkg, "/a");
const base = {
  workflow: "daily",
  id: "last",
  status: "complete",
  acceptedAt: 20,
  review: { pass: true },
  manifest: initial,
};
test("Track declaration changes without exposing commands or dependency URLs", () => {
  const current = captureManifest(
    {
      ...pkg,
      version: "2",
      scripts: { test: "keep", build: "new command", lint: "other" },
      dependencies: { lib: "file:/private/value" },
      devDependencies: {},
    },
    "/a",
  );
  const diff = compareApproved(current, [base]);
  assert.deepEqual(diff.changes, {
    added: [["scripts", "lint"]],
    changed: [
      ["scripts", "build"],
      ["dependencies", "lib"],
    ],
    removed: [["devDependencies", "gone"]],
  });
  assert.doesNotMatch(
    JSON.stringify([initial, current, diff]) + changeReport(diff, "en"),
    /command|private|\/a"/,
  );
  assert.match(changeReport(diff, "zh"), /移除/);
  assert.match(
    changeReport(compareApproved(initial, [base]), "en"),
    /No changes/,
  );
  assert.throws(() => captureManifest({ scripts: ["bad"] }, "/a"));
  assert.throws(() => captureManifest({ dependencies: { lib: null } }, "/a"));
});
test("Only comparable, successful approvals qualify, even if approved out of queue order", () => {
  const ignored = [
    { ...base, manifest: undefined },
    { ...base, manifest: captureManifest(pkg, "/b") },
    { ...base, manifest: captureManifest({ ...pkg, name: "beta" }, "/a") },
    { ...base, review: { pass: false } },
    { ...base, status: "review" },
    { ...base, workflow: "ops" },
  ].map((j, i) => ({ ...j, acceptedAt: 30, id: "skip" + i }));
  assert.equal(compareApproved(initial, ignored).baseline, null);
  assert.equal(
    compareApproved(initial, [
      base,
      ...ignored,
      { ...base, id: "earlier", acceptedAt: 10 },
    ]).baseline,
    "last",
  );
});

test("Handoff takes a bounded list of names from the approved project only", () => {
  const changed = captureManifest(
    { ...pkg, scripts: { unapproved: "private command" } },
    "/a",
  );
  assert.deepEqual(approvedScripts(latestApproval(changed, [base])), {
    id: "last",
    names: ["build", "test"],
    total: 2,
  });
  assert.equal(
    approvedScripts(latestApproval(captureManifest(pkg, "/b"), [base])),
    undefined,
  );
  assert.equal(
    approvedScripts(latestApproval(initial, [{ ...base, status: "review" }])),
    undefined,
  );
  const names = [
    "",
    "<tag>",
    "x".repeat(65),
    "line\nbreak",
    "a\u202Eb",
    "dev:app",
    "test/ui",
    ...Array.from({ length: 8 }, (_, i) => "task-" + i),
  ];
  const manifest = captureManifest(
    {
      scripts: Object.fromEntries(
        names.map((name) => [name, "private command"]),
      ),
      dependencies: { secret: "url" },
    },
    "/a",
  );
  const summary = approvedScripts({ ...base, manifest });
  assert.deepEqual(summary, {
    id: "last",
    names: names.slice(5, 13),
    total: names.length,
  });
});

test("Keep start and test visible in a long multilingual manifest", () => {
  const names = [
    "开始",
    "测试:单元",
    ...Array.from({ length: 20 }, (_, i) => "lint:" + i),
    "test",
    "start",
  ];
  const manifest = captureManifest(
    { scripts: Object.fromEntries(names.map((n) => [n, "value"])) },
    "/a",
  );
  assert.deepEqual(approvedScripts({ ...base, manifest }), {
    id: "last",
    names: [
      "test",
      "start",
      "开始",
      "测试:单元",
      "lint:0",
      "lint:1",
      "lint:2",
      "lint:3",
    ],
    total: 24,
  });
});

test("Approval checks the saved declarations and version, including older snapshots", () => {
  const job = { manifest: initial, comparison: { baseline: null } };
  const edited = captureManifest(
    {
      ...pkg,
      scripts: { build: "new command", test: "keep" },
      dependencies: { lib: "file:local-only" },
    },
    "/a",
  );
  const conflict = approvalConflict(job, edited, []);
  assert.equal(conflict.reason, "changed");
  assert.deepEqual(conflict.changes.changed, [
    ["scripts", "build"],
    ["dependencies", "lib"],
  ]);
  assert.doesNotMatch(
    JSON.stringify(conflict),
    /new command|local-only|versionStamp|fields/,
  );
  const bumped = captureManifest({ ...pkg, version: "2" }, "/a");
  assert.equal(approvalConflict(job, bumped, []).versionChanged, true);
  const legacy = {
    manifest: { project: initial.project, fields: initial.fields },
  };
  assert.equal(approvalConflict(legacy, bumped, []), null);
  assert.equal(approvalConflict(legacy, edited, []).reason, "changed");
  assert.equal(
    approvalConflict(
      job,
      captureManifest(
        { ...pkg, scripts: { test: "keep", build: "old command" } },
        "/a",
      ),
      [],
    ),
    null,
  );
});
test("Recheck the latest approved baseline without comparing unrelated projects", () => {
  const job = { manifest: initial, comparison: { baseline: base.id } };
  assert.equal(approvalConflict(job, initial, [base]), null);
  const newer = { ...base, id: "newer", acceptedAt: 21 };
  assert.deepEqual(approvalConflict(job, initial, [base, newer]), {
    reason: "baselineChanged",
    replaced: { id: newer.id, acceptedAt: newer.acceptedAt },
  });
  assert.deepEqual(approvalConflict(job, null, [base]), {
    reason: "unavailable",
    replaced: null,
  });
  for (const other of [
    captureManifest(pkg, "/b"),
    captureManifest({ ...pkg, name: "another" }, "/a"),
  ])
    assert.deepEqual(approvalConflict(job, other, [base]), {
      reason: "other",
      replaced: null,
    });
});

test("Reordering tied approvals cannot change the baseline or the next handoff", () => {
  const previous = { ...base, id: "z", created: 9 };
  const edited = captureManifest(
    {
      ...pkg,
      scripts: { dev: "private" },
      dependencies: { lib: "^2" },
    },
    "/a",
  );
  const recent = { ...base, id: "a", created: 10, manifest: edited };
  function verify(a, b, expected, names, dependencies) {
    for (const jobs of [
      [a, b],
      [b, a],
    ]) {
      const diff = compareApproved(edited, jobs);
      assert.equal(diff.baseline, expected);
      assert.deepEqual(diff.changes.changed, dependencies);
      assert.deepEqual(
        approvedScripts(latestApproval(edited, jobs)).names,
        names,
      );
      const job = { manifest: edited, comparison: diff };
      assert.equal(approvalConflict(job, edited, [...jobs].reverse()), null);
    }
  }
  verify(previous, recent, "a", ["dev"], []);
  verify(
    previous,
    { ...recent, created: 9 },
    "z",
    ["build", "test"],
    [["dependencies", "lib"]],
  );
  const first = { ...recent, approvalOrder: nextApprovalOrder(edited, [], 20) };
  const second = {
    ...previous,
    approvalOrder: nextApprovalOrder(initial, [first], 20),
  };
  assert.equal(first.approvalOrder, 1);
  assert.equal(second.approvalOrder, 2);
  assert.equal(nextApprovalOrder(initial, [second, first], 20), 3);
  assert.equal(nextApprovalOrder(initial, [second, first], 21), 1);
  assert.equal(
    nextApprovalOrder(captureManifest(pkg, "/b"), [second, first], 20),
    1,
  );
  verify(second, first, "z", ["build", "test"], [["dependencies", "lib"]]);
  verify(
    { ...previous, approvalOrder: 2 },
    { ...recent, acceptedAt: 21 },
    "a",
    ["dev"],
    [],
  );
});
