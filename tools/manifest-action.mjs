import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { compareFields, declarations } from "../public/manifest-diff.js";

const limit = 1024 * 1024;
class ReviewError extends Error {}
function git(...args) {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: limit,
    windowsHide: true,
    env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
  });
}

// Read objects from the checked-out history, never from the working tree.
function requireCommit(sha) {
  if (!/^[a-f0-9]{40}$/i.test(sha) || /^0+$/.test(sha))
    throw new ReviewError(
      "Supply two full commit SHAs. A new branch may have no previous tip.",
    );
  try {
    if (git("cat-file", "-t", sha).toString().trim() !== "commit")
      throw Error();
  } catch {
    throw new ReviewError(
      "Both commits must be available locally. Check out the full history with fetch-depth set to 0.",
    );
  }
}

function snapshot(sha, path) {
  const entry = git(
    "--literal-pathspecs",
    "ls-tree",
    "--full-tree",
    "-z",
    sha,
    "--",
    path,
  ).toString();
  if (!entry) return null;
  const match = /^100(?:644|755) blob ([a-f0-9]{40})\t/.exec(entry);
  if (!match || entry.slice(match[0].length) !== path + "\0")
    throw new ReviewError("The manifest must be a regular file.");
  return readBlob(match[1]);
}

let remaining = 16 * limit;
function readBlob(id) {
  const size = Number(git("cat-file", "-s", id));
  if (size > limit)
    throw new ReviewError("Each manifest must fit within 1 MiB.");
  remaining -= size;
  if (remaining < 0)
    throw new ReviewError(
      "Changed manifests together must fit within 16 MiB across both commits.",
    );
  try {
    const json = new TextDecoder("utf-8", { fatal: true }).decode(
      git("cat-file", "blob", id),
    );
    return declarations(JSON.parse(json));
  } catch {
    throw new ReviewError(
      "Expected a UTF-8 JSON object with string-valued script and dependency entries.",
    );
  }
}

const code = (value) => "`" + value + "`";
const allManifests = "**/package.json";
const validPath = (path) =>
  path.length <= 512 &&
  /^([\p{L}\p{N}_.@ -]+\/)*package\.json$/u.test(path) &&
  path.split("/").every((p) => p !== "." && p !== ".." && p.trim() === p);

// Diff the trees directly. A move is a deletion and an addition, regardless
// of local rename settings. The fixed glob also includes the root manifest.
function* changedFiles(base, head) {
  const records = git(
    "diff-tree",
    "-r",
    "--no-renames",
    "--no-commit-id",
    "--no-abbrev",
    "--raw",
    "-z",
    base,
    head,
    "--",
    ":(glob)" + allManifests,
  )
    .toString()
    .split("\0");
  if (records.pop() !== "" || records.length % 2)
    throw new ReviewError("Incomplete manifest list.");
  if (records.length / 2 > 100)
    throw new ReviewError("Review up to 100 changed manifests at a time.");
  for (let i = 0; i < records.length; i += 2) {
    const row =
      /^:(000000|100644|100755) (000000|100644|100755) ([a-f0-9]{40}) ([a-f0-9]{40}) [ADM]$/.exec(
        records[i],
      );
    if (!row)
      throw new ReviewError("Every changed manifest must be a regular file.");
    yield {
      path: records[i + 1],
      before: row[1] === "000000" ? null : readBlob(row[3]),
      after: row[2] === "000000" ? null : readBlob(row[4]),
    };
  }
}

function enabled(value, input) {
  if (!value || value === "false") return false;
  if (value === "true") return true;
  throw new ReviewError("Set " + input + " to true or false.");
}

function review(env) {
  let base = env.INPUT_BASE;
  if (!base) {
    const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8"));
    if (env.GITHUB_EVENT_NAME === "pull_request")
      base = event.pull_request?.base?.sha;
    else if (env.GITHUB_EVENT_NAME === "push") base = event.before;
  }
  const head = env.INPUT_HEAD || env.GITHUB_SHA;
  const path = env.INPUT_MANIFEST || "package.json";
  const batch = path === allManifests;
  if (!batch && !validPath(path))
    throw new ReviewError(
      "Use a relative path ending in package.json with no dot segments, or **/package.json.",
    );
  const names = enabled(env.INPUT_NAMES, "names");
  const paths = enabled(env.INPUT_PATHS, "paths");
  requireCommit(base);
  requireCommit(head);
  const files = batch
    ? changedFiles(base, head)
    : [{ path, before: snapshot(base, path), after: snapshot(head, path) }];
  const options = { batch, names, paths };
  const result = summarize(files, options);
  const report = render(base, head, options, result);
  appendFileSync(env.GITHUB_STEP_SUMMARY, report);
  for (const [key, n] of Object.entries(result.counts))
    appendFileSync(env.GITHUB_OUTPUT, key + "=" + n + "\n");
}

function summarize(files, { batch, paths, names }) {
  const counts = { added: 0, changed: 0, removed: 0 };
  const sections = new Map(
    Object.keys(declarations({})).map((field) => [field, { ...counts }]),
  );
  const rows = [],
    entries = [];
  for (const { path, before, after } of files) {
    if (!before && !after)
      throw new ReviewError(
        "No manifest was found at this path in either commit.",
      );
    const diff = compareFields(
      before ?? declarations({}),
      after ?? declarations({}),
    );
    const number = rows.length + 1;
    const showPath = paths && path.length <= 120 && validPath(path);
    const label = showPath ? path : "File " + number;
    const row = {
      label,
      showPath,
      state: !before ? "added" : !after ? "removed" : "updated",
      counts: [],
    };
    for (const [kind, items] of Object.entries(diff)) {
      counts[kind] += items.length;
      row.counts.push(items.length);
      for (const [group, name] of items) {
        sections.get(group)[kind]++;
        if (
          names &&
          entries.length < 24 &&
          /^@?[\p{L}\p{N}_][\p{L}\p{N}._:/-]{0,95}$/u.test(name)
        ) {
          entries.push(
            "- " +
              (batch ? code(label) + " · " : "") +
              kind +
              " · " +
              group +
              " · " +
              code(name),
          );
        }
      }
    }
    rows.push(row);
  }
  counts.total = counts.added + counts.changed + counts.removed;
  if (batch) counts.manifests = rows.length;
  return { counts, sections, rows, entries };
}

function render(
  base,
  head,
  { batch, paths, names },
  { counts, sections, rows, entries },
) {
  const lines = [
    "## Pixel Crew · package.json",
    "",
    code(base.slice(0, 12)) + " → " + code(head.slice(0, 12)),
    "",
    ...(batch
      ? [
          rows.length === 0
            ? "No package.json files changed."
            : rows.length +
              " changed " +
              (rows.length === 1 ? "manifest." : "manifests."),
          "",
        ]
      : []),
    !batch && rows[0].state === "added"
      ? "Manifest added."
      : !batch && rows[0].state === "removed"
        ? "Manifest removed."
        : counts.total === 0
          ? "No script or dependency declarations changed."
          : "**" +
            counts.total +
            "** " +
            (counts.total === 1
              ? "declaration differs."
              : "declarations differ."),
    "",
    "| Section | Added | Changed | Removed |",
    "| --- | ---: | ---: | ---: |",
  ];
  for (const [field, values] of sections)
    lines.push(
      "| " + code(field) + " | " + Object.values(values).join(" | ") + " |",
    );
  if (batch && rows.length) {
    lines.push(
      "",
      "### Changed manifests",
      "",
      "Added (+), changed (~) and removed (−) declarations per file.",
      "",
      "| File | + | ~ | − |",
      "| --- | ---: | ---: | ---: |",
    );
    for (const row of rows)
      lines.push(
        "| " +
          code(row.label) +
          (row.state === "updated" ? "" : " (" + row.state + ")") +
          " | " +
          row.counts.join(" | ") +
          " |",
      );
    if (!paths) lines.push("", "File paths are hidden by default.");
    else if (rows.some((row) => !row.showPath))
      lines.push("", "Some paths were replaced with file numbers.");
  }
  if (names && counts.total) {
    lines.push("", "### Entry names", "", ...entries);
    if (entries.length < counts.total)
      lines.push(
        "",
        counts.total -
          entries.length +
          " omitted by the display or length limits.",
      );
  }
  lines.push(
    "",
    "Compares declarations only. No project scripts were run by this action.",
    "",
  );
  return lines.join("\n");
}

try {
  review(process.env);
} catch (error) {
  console.error(
    "::error::" +
      (error instanceof ReviewError
        ? error.message
        : "Could not read the local comparison or write the Actions report."),
  );
  process.exitCode = 1;
}
