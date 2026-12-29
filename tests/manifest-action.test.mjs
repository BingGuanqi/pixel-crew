import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const action = fileURLToPath(
  new URL("../tools/manifest-action.mjs", import.meta.url),
);
function fixture(t, manifest = "package.json") {
  const root = mkdtempSync(join(tmpdir(), "crew reviews "));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const cwd = join(root, "checkout"),
    summary = join(root, "summary"),
    output = join(root, "output"),
    event = join(root, "event");
  mkdirSync(cwd);
  const path = resolve(cwd, manifest);
  mkdirSync(dirname(path), { recursive: true });
  const git = (...args) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  git("init", "-q");
  const commit = (pkg) => {
    if (pkg === null) rmSync(path, { force: true });
    else
      writeFileSync(path, typeof pkg === "string" ? pkg : JSON.stringify(pkg));
    git("add", "-A");
    git(
      "-c",
      "user.name=Test",
      "-c",
      "user.email=test@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "commit",
      "--allow-empty",
      "-qm",
      "revision",
    );
    return git("rev-parse", "HEAD");
  };
  function run(base, head, options = {}, ok = true) {
    for (const file of [summary, output]) rmSync(file, { force: true });
    writeFileSync(
      event,
      JSON.stringify({ pull_request: { base: { sha: base } }, before: base }),
    );
    const result = spawnSync(process.execPath, [action], {
      cwd,
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_EVENT_NAME: "pull_request",
        GITHUB_EVENT_PATH: event,
        GITHUB_SHA: head,
        GITHUB_STEP_SUMMARY: summary,
        GITHUB_OUTPUT: output,
        INPUT_BASE: "",
        INPUT_HEAD: "",
        INPUT_MANIFEST: manifest,
        INPUT_NAMES: "",
        ...options,
      },
    });
    const read = (file) => (existsSync(file) ? readFileSync(file, "utf8") : "");
    const report = read(summary),
      counts = read(output);
    assert.equal(result.status, ok ? 0 : 1, result.stderr);
    assert.equal(result.stdout, "");
    assert.doesNotMatch(
      report + counts + result.stderr,
      /hidden-value|secret-name|private-url/,
    );
    if (!ok) {
      assert.match(result.stderr, /^::error::/);
      assert.equal(report + counts, "");
      return result.stderr;
    }
    assert.equal(result.stderr, "");
    return { report, counts };
  }
  return { commit, path, run };
}

test("Review the merge result from Git objects and keep names opt-in", (t) => {
  const { commit, path, run } = fixture(t, "packages/My App/package.json");
  const base = commit({
    scripts: { start: "hidden-value", old: "old" },
    dependencies: { lib: "1" },
  });
  const head = commit({
    scripts: { start: "hidden-value", test: "hidden-value" },
    dependencies: { lib: "private-url" },
  });
  writeFileSync(path, "this uncommitted edit is ignored");
  const { counts, report } = run(base, head);
  assert.equal(counts, "added=1\nchanged=1\nremoved=1\ntotal=3\n");
  assert.doesNotMatch(report, /test|old|lib/);
  assert.match(report, /dependencies. \| 0 \| 1 \| 0/);
  const named = run(base, head, {
    GITHUB_EVENT_NAME: "push",
    INPUT_NAMES: "true",
  });
  assert.match(named.report, /changed · dependencies · .lib/);
  assert.match(named.report, /removed · scripts · .old/);
  assert.match(named.report, /added · scripts · .test/);
  assert.equal(named.counts, counts);
  assert.match(
    run(base, head, { INPUT_BASE: head, INPUT_HEAD: head }).report,
    /No script or dependency/,
  );
});
test("Distinguish a new or removed file from missing history", (t) => {
  const { commit, run } = fixture(t);
  const a = commit(null),
    b = commit({ devDependencies: { "@org/tool": "private-url" } });
  assert.match(run(a, b).report, /Manifest added/);
  assert.match(run(b, a).report, /Manifest removed/);
  assert.match(run(a, a, {}, false), /either commit/);
  assert.match(run(a, b, { INPUT_BASE: "1".repeat(40) }, false), /fetch-depth/);
  assert.match(run(a, b, { INPUT_HEAD: "0".repeat(40) }, false), /full commit/);
  for (const bad of [
    "../package.json",
    "dir//package.json",
    "other.json",
    "/package.json",
  ])
    assert.match(run(a, b, { INPUT_MANIFEST: bad }, false), /relative path/);
});
test("Truncate names without changing counts and keep invalid input out of logs", (t) => {
  const { commit, run } = fixture(t);
  const a = commit({});
  const scripts = {
    "secret-name\ninline": "hidden-value",
    "测试:单元": "hidden-value",
  };
  for (let i = 0; i < 30; i++) scripts["task" + i] = "hidden-value";
  const b = commit({ scripts });
  const { report, counts } = run(a, b, { INPUT_NAMES: "true" });
  assert.match(report, /测试:单元/);
  assert.match(report, /8 omitted/);
  assert.equal(report.match(/^- added/gm).length, 24);
  assert.match(counts, /total=32/);
  for (const invalid of [
    "{hidden-value",
    { scripts: { start: ["hidden-value"] } },
  ])
    assert.match(run(a, commit(invalid), {}, false), /UTF-8/);
  assert.match(run(a, commit("x".repeat(1024 * 1024 + 1)), {}, false), /1 MiB/);
});
