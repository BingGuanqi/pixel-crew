import { hasDelivery } from "./planning.js";

// Compare the two stored deliveries. The old text sent to the model can be
// shortened and is never a reliable baseline for a manager's review.
export function revisionDiff(job, jobs) {
  if (!job.parent || !hasDelivery(job)) return null;
  const original = jobs.find((j) => j.id === job.parent);
  if (!hasDelivery(original) || original.rework !== job.id)
    return { state: "missing" };
  const before = original.review.result;
  const after = job.review.result;
  if (typeof before !== "string" || typeof after !== "string")
    return { state: "missing" };

  const shortened =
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
