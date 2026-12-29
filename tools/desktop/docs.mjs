import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, posix } from "node:path";

function checkReleaseLinks(file, shipped, version) {
  const repo = "https://github.com/BingGuanqi/pixel-crew";
  const base = `${repo}/releases/download/v${version}`;
  const required = [
    `${repo}/releases/download/actions-v1.0.1/pixel-crew-actions.html`,
    `${base}/pixel-crew-desktop.zip`,
  ];
  if (file.startsWith("README")) {
    required.push(
      `npx ${base}/pixel-crew.tgz --open`,
      `${repo}/blob/v${version}/package.json`,
      `${repo}/releases/tag/v${version}`,
    );
  }
  for (const entry of required) {
    assert(shipped.includes(entry), `${file} missing ${entry}`);
  }
  // Keep historical recordings pinned, but always install the current office.
  for (const [link] of shipped.matchAll(
    /releases\/download\/v[^/\s]+\/pixel-crew(?:-desktop\.zip|-actions\.html|\.tgz)/g,
  )) {
    assert(
      link.startsWith(`releases/download/v${version}/`),
      `${file} stale link ${link}`,
    );
  }
}

export function checkDocs(installed, compact = false) {
  const { version, files } = JSON.parse(readFileSync("package.json", "utf8"));
  const docs = files.filter((n) => n.startsWith("docs/"));
  // Check the copies a user receives, not source files beside the tests.
  for (const file of [
    "README.md",
    "README.zh-CN.md",
    "CONTRIBUTING.md",
    ...docs.filter((n) => n.endsWith(".md")),
  ]) {
    const source = readFileSync(file, "utf8");
    const shipped = readFileSync(join(installed, file), "utf8");
    if (file.startsWith("README") || file === "docs/actions.md") {
      checkReleaseLinks(file, shipped, version);
    }
    const fences = /^```[^\n]*\n[\s\S]*?^```[ \t]*(?=\r?\n|$)/gm;
    assert.deepEqual(
      shipped.match(fences),
      source.match(fences),
      file + " changed a code sample",
    );
    const body = shipped.replace(fences, "");
    if (compact) assert.doesNotMatch(body, /<img\b|!\[[^\]]*\]\(/i, file);
    for (const [, raw] of body.matchAll(/(?:src(?:set)?="|\]\()([^")]+)/g)) {
      const target = raw.split("#")[0];
      if (!target || /^https?:/.test(target)) continue;
      const dest = posix.join(posix.dirname(file), target);
      assert(
        !dest.startsWith("../") && existsSync(join(installed, dest)),
        file + " missing " + dest,
      );
    }
  }
}
