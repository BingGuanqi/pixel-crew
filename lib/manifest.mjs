import { createHash } from "node:crypto";

import { declarations, compareFields } from "../public/manifest-diff.js";
const fingerprint = (value) => createHash("sha256").update(value).digest("hex");

// Symbols stay out of the snapshot API and tools. Persist only names and
// fingerprints, never command text, dependency URLs or the project directory.
export const localManifest = Symbol("localManifest");

export function captureManifest(pkg, directory) {
  const fields = declarations(pkg, fingerprint);
  const project = fingerprint(JSON.stringify([directory, pkg.name ?? ""]));
  return {
    project,
    fields,
    versionStamp: fingerprint(JSON.stringify(pkg.version ?? null)),
  };
}

// Older snapshots have no order within a millisecond. Break those ties
// consistently by creation time and ID, even when storage reorders the jobs.
function compareApproval(a, b) {
  return (
    a.acceptedAt - b.acceptedAt ||
    (a.approvalOrder ?? 0) - (b.approvalOrder ?? 0) ||
    (a.created ?? 0) - (b.created ?? 0) ||
    (a.id === b.id ? 0 : a.id > b.id ? 1 : -1)
  );
}

export function latestApproval(current, jobs) {
  return jobs.reduce(
    (latest, j) =>
      j.workflow === "daily" &&
      j.status === "complete" &&
      j.review?.pass &&
      j.manifest?.project === current.project &&
      Number.isFinite(j.acceptedAt) &&
      j.acceptedAt >= 0 &&
      (!latest || compareApproval(j, latest) > 0)
        ? j
        : latest,
    null,
  );
}
// Record the decision sequence without changing the manager's wall clock.
export function nextApprovalOrder(current, jobs, time) {
  const last = latestApproval(
    current,
    jobs.filter((j) => j.acceptedAt === time),
  );
  return (last?.approvalOrder ?? 0) + 1;
}

// Compare the saved job with a fresh read, not the collection cache. The
// comparison in its report remains frozen at the original collection time.
export function approvalConflict(job, current, jobs) {
  const saved = job.manifest;
  const prior = latestApproval(saved, jobs);
  const replaced =
    prior && prior.id !== job.comparison?.baseline
      ? { id: prior.id, acceptedAt: prior.acceptedAt }
      : null;
  if (!current) return { reason: "unavailable", replaced };
  if (current.project !== saved.project) return { reason: "other", replaced };
  const changes = compareFields(saved.fields, current.fields);
  // Snapshots saved before version tracking still support declaration checks.
  const versionChanged =
    !!saved.versionStamp && saved.versionStamp !== current.versionStamp;
  if (versionChanged || Object.values(changes).some((rows) => rows.length))
    return { reason: "changed", changes, versionChanged, replaced };
  return replaced ? { reason: "baselineChanged", replaced } : null;
}

// A draft is based on the accepted manifest, even if the file has changed.
// Omit names we cannot display as one short, unambiguous line.
export function approvedScripts(approval) {
  const scripts = approval?.manifest?.fields?.scripts;
  if (!Array.isArray(scripts)) return;
  const primary = [],
    other = [];
  for (const [name] of scripts) {
    if (/^(start|dev|test|build)$/u.test(name)) primary.push(name);
    else if (
      other.length < 8 &&
      /^[\p{L}\p{N}_][\p{L}\p{N}_:./-]{0,63}$/u.test(name)
    )
      other.push(name);
  }
  return {
    id: approval.id,
    names: [...primary, ...other].slice(0, 8),
    total: scripts.length,
  };
}

export function compareApproved(current, jobs) {
  const prior = latestApproval(current, jobs);
  if (!prior) return { baseline: null };
  const changes = compareFields(prior.manifest.fields, current.fields);
  return { baseline: prior.id, acceptedAt: prior.acceptedAt, changes };
}

export function changeReport(diff, language) {
  const en = language === "en";
  if (!diff.baseline)
    return en
      ? "No approved comparison yet. Approve this snapshot to use it as a baseline."
      : "尚无可比较的已验收快照。批准后可作为后续基准。";
  const lines = [
    (en ? "## Changes since approval · " : "## 对比已验收快照 · ") +
      new Date(diff.acceptedAt).toISOString(),
  ];
  for (const [k, title] of [
    ["added", "新增"],
    ["changed", "修改"],
    ["removed", "移除"],
  ]) {
    for (const [section, name] of diff.changes[k]) {
      lines.push(
        "- " +
          (en ? k : title) +
          " · " +
          section +
          " · " +
          JSON.stringify(name),
      );
    }
  }
  if (lines.length === 1)
    lines.push(
      en
        ? "No changes to scripts or dependencies."
        : "脚本和依赖声明均无变化。",
    );
  return lines.join("\n");
}
