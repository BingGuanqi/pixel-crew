// node tools/trace/pack.mjs OUTPUT_DIRECTORY
// Build the viewer, portable Node command and npx tarball together.
import { execFileSync } from "node:child_process";
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  copyFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseReplay } from "./pixel-crew-replay/scripts/parse.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const here = fileURLToPath(new URL(".", import.meta.url));
const read = (name) =>
  readFileSync(join(here, name), "utf8").replaceAll("\r\n", "\n");
assert(process.argv[2], "Supply an output directory");
const out = resolve(process.argv[2]);
mkdirSync(out, { recursive: true });
const viewer = join(out, "pixel-crew-tools.html");
execFileSync(process.execPath, [join(here, "build.mjs"), viewer]);
const browser = await chromium.launch();
let art;
try {
  const p = await browser.newPage({ offline: true });
  await p.goto(pathToFileURL(viewer).href);
  art = await p.evaluate(() => deskArt(motionFaces));
} finally {
  await browser.close();
}
if (process.argv[3] === "--refresh-skill") {
  const { skipped, spans } = parseReplay(
    read("../../docs/tool-replay.svg").trim(),
  );
  const example = [skipped, ...spans.map(({ g, a, b }) => [g, a, b])];
  writeFileSync(
    join(here, "pixel-crew-replay/assets/office.json"),
    JSON.stringify({ example, ...art }, null, 2) + "\n",
  );
}
// The agent skill runs these modules directly. Inline the same sources
// in the single-file CLI so it can still be downloaded on its own.
function inline(name) {
  return read("pixel-crew-replay/scripts/" + name + ".mjs")
    .replace(/^import [^;]+;\n\n?/gm, "")
    .replace(/^export /gm, "");
}
const cmd = "pixel-crew-motion.mjs";
const script = [
  "#!/usr/bin/env node",
  "// Pixel Crew · MIT · https://github.com/BingGuanqi/pixel-crew",
  inline("parse"),
  inline("motion"),
  "const artwork=" + JSON.stringify(art) + ";",
  read("cli.mjs").replace("/* file reader */", () => inline("input").trimEnd()),
].join("\n");
writeFileSync(join(out, cmd), script, { mode: 0o755 });
const dir = mkdtempSync(join(tmpdir(), "pixel-crew-motion-"));
try {
  const pkg = {
    name: "pixel-crew-motion",
    version: "1.3.1",
    private: true,
    license: "MIT",
    type: "module",
    engines: { node: ">=24" },
    bin: { "pixel-crew-motion": "./" + cmd },
    files: [cmd],
  };
  writeFileSync(join(dir, "package.json"), JSON.stringify(pkg, null, 2) + "\n");
  copyFileSync(join(out, cmd), join(dir, cmd));
  copyFileSync(join(here, "../../LICENSE"), join(dir, "LICENSE"));
  execFileSync("npm", ["pack", "--silent", "--offline", "--ignore-scripts"], {
    cwd: dir,
    shell: process.platform === "win32",
  });
  copyFileSync(
    join(dir, pkg.name + "-" + pkg.version + ".tgz"),
    join(out, "pixel-crew-motion.tgz"),
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
