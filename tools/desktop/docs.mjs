import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, posix } from "node:path";

export function checkDocs(installed, compact = false) {
  const docs = JSON.parse(readFileSync("package.json", "utf8")).files.filter(
    (n) => n.startsWith("docs/"),
  );
  // Check the copies a user receives, not source files beside the tests.
  for (const file of [
    "README.md",
    "README.zh-CN.md",
    "CONTRIBUTING.md",
    ...docs.filter((n) => n.endsWith(".md")),
  ]) {
    const source = readFileSync(file, "utf8");
    const shipped = readFileSync(join(installed, file), "utf8");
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
