import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { compareFields, declarations } from "../public/manifest-diff.js";

const limit = 1024 * 1024;
class ReviewError extends Error {}
function git(...args) {
  return execFileSync(
    "git",
    ["--no-replace-objects", "--literal-pathspecs", ...args],
    {
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: limit,
      windowsHide: true,
      env: { ...process.env, GIT_NO_LAZY_FETCH: "1" },
    },
  );
}

// Read objects from the checked-out history, never from the working tree.
function snapshot(sha, path) {
  if (!/^[a-f0-9]{40}$/i.test(sha) || /^0+$/.test(sha))
    throw new ReviewError(
      "Supply two full commit SHAs. A new branch may have no previous tip.",
    );
  let entry;
  try {
    if (git("cat-file", "-t", sha).toString().trim() !== "commit")
      throw Error();
    entry = git("ls-tree", "--full-tree", "-z", sha, "--", path).toString();
  } catch {
    throw new ReviewError(
      "Both commits must be available locally. Check out the full history with fetch-depth set to 0.",
    );
  }
  if (!entry) return null;
  const match = /^100(?:644|755) blob ([a-f0-9]{40})\t/.exec(entry);
  if (!match || entry.slice(match[0].length) !== path + "\0")
    throw new ReviewError("The manifest must be a regular file.");
  const id = match[1];
  if (Number(git("cat-file", "-s", id)) > limit)
    throw new ReviewError("Each manifest must fit within 1 MiB.");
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
  if (
    path.length > 512 ||
    !/^([\p{L}\p{N}_.@ -]+\/)*package\.json$/u.test(path) ||
    path.split("/").some((p) => p === "." || p === ".." || p.trim() !== p)
  )
    throw new ReviewError(
      "Use a relative path ending in package.json with no dot segments.",
    );
  const names = env.INPUT_NAMES || "false";
  if (!["true", "false"].includes(names))
    throw new ReviewError("Set names to true or false.");
  const before = snapshot(base, path),
    after = snapshot(head, path);
  if (!before && !after)
    throw new ReviewError(
      "No manifest was found at this path in either commit.",
    );
  const diff = compareFields(
    before ?? declarations({}),
    after ?? declarations({}),
  );
  const counts = Object.fromEntries(
    Object.entries(diff).map(([k, v]) => [k, v.length]),
  );
  counts.total = counts.added + counts.changed + counts.removed;
  const code = (value) => "\x60" + value + "\x60";
  const lines = [
    "## Pixel Crew · package.json",
    "",
    code(base.slice(0, 12)) + " → " + code(head.slice(0, 12)),
    "",
    !before
      ? "Manifest added."
      : !after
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
  for (const field of Object.keys(before ?? after)) {
    const row = Object.values(diff).map(
      (entries) => entries.filter(([key]) => key === field).length,
    );
    lines.push("| " + code(field) + " | " + row.join(" | ") + " |");
  }
  if (names === "true" && counts.total) {
    lines.push("", "### Entry names", "");
    let shown = 0;
    for (const [kind, entries] of Object.entries(diff)) {
      for (const [group, name] of entries) {
        if (shown === 24) break;
        if (!/^@?[\p{L}\p{N}_][\p{L}\p{N}._:/-]{0,95}$/u.test(name)) continue;
        lines.push("- " + kind + " · " + group + " · " + code(name));
        shown++;
      }
    }
    if (shown < counts.total)
      lines.push(
        "",
        counts.total - shown + " omitted by the display or length limits.",
      );
  }
  lines.push(
    "",
    "Compares declarations only. No project scripts were run by this action.",
    "",
  );
  appendFileSync(env.GITHUB_STEP_SUMMARY, lines.join("\n"));
  for (const [key, n] of Object.entries(counts))
    appendFileSync(env.GITHUB_OUTPUT, key + "=" + n + "\n");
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
