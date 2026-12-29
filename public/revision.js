import { hasDelivery } from "./planning.js";

// Requests can share a goal or a timestamp. Only reciprocal links identify
// the same review. Never number a partial chain or cross an ambiguous link.
export function deliveryHistory(job, jobs) {
  if (!job.parent && !job.rework) return [job];
  const index = new Map();
  for (const item of jobs) index.set(item.id, index.has(item.id) ? null : item);
  if (index.get(job.id) !== job) return null;
  const seen = new Set([job.id]);
  const chain = [job];
  for (const [link, back] of [
    ["parent", "rework"],
    ["rework", "parent"],
  ]) {
    let current = job;
    while (current[link]) {
      const next = index.get(current[link]);
      if (!next || seen.has(next.id) || next[back] !== current.id) return null;
      seen.add(next.id);
      chain.push(next);
      current = next;
    }
    if (link === "parent") chain.reverse();
  }
  return chain;
}

// Always compare stored text, never the shortened prompt sent to the model.
export function revisionDiff(
  job,
  jobs,
  first = false,
  chain = deliveryHistory(job, jobs),
) {
  if (!job.parent || !hasDelivery(job)) return null;
  const original = first ? chain?.[0] : chain?.find((j) => j.id === job.parent);
  if (!hasDelivery(original)) return { state: "missing" };
  const before = original.review.result;
  const after = job.review.result;
  if (typeof before !== "string" || typeof after !== "string")
    return { state: "missing" };

  const shortened =
    original.id === job.parent &&
    typeof job.previous === "string" &&
    job.previous.length < before.length &&
    before.startsWith(job.previous);
  if (before === after) return { state: "same", shortened };

  // Bound both the matrix and the number of DOM elements on long reports.
  if (before.length + after.length > 120000)
    return { state: "large", shortened };
  const a = before.split(/\r\n|\r|\n/);
  const b = after.split(/\r\n|\r|\n/);
  if (a.length + b.length > 1200) return { state: "large", shortened };

  // Longest common subsequence, deleting first when matches are tied.
  const width = b.length + 1;
  const table = new Uint16Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i--) {
    for (let k = b.length - 1; k >= 0; k--) {
      const at = i * width + k;
      table[at] =
        a[i] === b[k]
          ? 1 + table[at + width + 1]
          : Math.max(table[at + width], table[at + 1]);
    }
  }
  const added = b.length - table[0];
  const removed = a.length - table[0];
  if (!added && !removed) return { state: "endings", shortened };
  const rows = [];
  let i = 0,
    k = 0;
  while (i < a.length || k < b.length) {
    const at = i * width + k;
    if (i < a.length && k < b.length && a[i] === b[k]) {
      rows.push(["context", a[i++]]);
      k++;
    } else if (
      k === b.length ||
      (i < a.length && table[at + width] >= table[at + 1])
    ) {
      rows.push(["removed", a[i++]]);
    } else {
      rows.push(["added", b[k++]]);
    }
  }
  return { state: "changed", added, removed, rows, shortened };
}
