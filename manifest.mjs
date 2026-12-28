import { createHash } from "node:crypto";

const groups = ["scripts", "dependencies", "devDependencies"];
const fingerprint = (value) => createHash("sha256").update(value).digest("hex");

// Symbols stay out of the snapshot API and tools. Persist only names and
// fingerprints, never command text, dependency URLs or the project directory.
export const localManifest = Symbol("localManifest");

export function captureManifest(pkg, directory) {
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg)) throw Error();
  const project = fingerprint(JSON.stringify([directory, pkg.name ?? ""]));
  const fields = {};
  for (const key of groups) {
    const source = pkg[key] === undefined ? {} : pkg[key];
    if (!source || typeof source !== "object" || Array.isArray(source))
      throw Error();
    fields[key] = Object.entries(source).map(([name, value]) => {
      if (typeof value !== "string") throw Error();
      return [name, fingerprint(value)];
    });
  }
  return { project, fields };
}

export function latestApproval(current, jobs) {
  return jobs.reduce(
    (latest, j) =>
      j.workflow === "daily" &&
      j.status === "complete" &&
      j.review?.pass &&
      j.manifest?.project === current.project &&
      j.acceptedAt >= (latest?.acceptedAt ?? 0)
        ? j
        : latest,
    null,
  );
}
export function compareApproved(current, jobs) {
  const prior = latestApproval(current, jobs);
  if (!prior) return { baseline: null };
  const changes = { added: [], changed: [], removed: [] };
  for (const key of groups) {
    const before = new Map(prior.manifest.fields[key]);
    const after = new Map(current.fields[key]);
    for (const [name, value] of after) {
      if (!before.has(name)) changes.added.push([key, name]);
      else if (before.get(name) !== value) changes.changed.push([key, name]);
    }
    for (const name of before.keys())
      if (!after.has(name)) changes.removed.push([key, name]);
  }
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
