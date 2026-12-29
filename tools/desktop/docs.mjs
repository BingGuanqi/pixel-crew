import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, posix } from "node:path";

function checkReleaseLinks(file, shipped, version) {
  const repo = "https://github.com/BingGuanqi/pixel-crew";
  const base = `${repo}/releases/download/v${version}`;
  const required = [
    `${base}/pixel-crew-actions.html`,
    `${base}/pixel-crew-desktop.zip`,
  ];
  if (file.startsWith("README")) {
    // The first copyable example should open the bundled project in any folder.
    const firstCommand = shipped.match(/^```sh\r?\n([\s\S]*?)^```/m);
    assert.equal(
      firstCommand?.[1].trim(),
      `npx ${base}/pixel-crew.tgz --open`,
      `${file} should start with the bundled project`,
    );
    required.push(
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
    if (compact) {
      assert.doesNotMatch(body, /<(?:img|picture)\b|!\[[^\]]*\]\(/i, file);
      // Dropping a portrait must keep the adjacent role and verdict readable.
      const summaryText = (text) =>
        [...text.matchAll(/<summary>(.*?)<\/summary>/gs)].map(([, title]) =>
          title.replace(/<[^>]+>/g, "").trim(),
        );
      assert.deepEqual(
        summaryText(shipped),
        summaryText(source),
        file + " changed a summary",
      );
    }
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
