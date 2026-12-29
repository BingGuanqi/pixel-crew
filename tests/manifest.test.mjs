import test from "node:test";
import assert from "node:assert/strict";
import {
  captureManifest,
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
