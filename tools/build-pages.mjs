// node tools/build-pages.mjs <new-directory>
// Publish only the contents of this directory to the gh-pages branch.
import { sessionsPage } from "../lib/sessions.mjs";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

if (process.argv.length !== 3) throw new Error("Supply a new output directory");
const dir = resolve(process.argv[2]);
mkdirSync(dir);
writeFileSync(
  join(dir, "sessions.html"),
  sessionsPage().replace('<html lang="en">', '<html lang="en" data-hosted>'),
);
for (const [builder, file] of [
  ["./tour/build.mjs", "index.html"],
  ["./issue/build.mjs", "issue.html"],
  ["./build-compare.mjs", "handoff.html"],
  ["./actions/build.mjs", "actions.html"],
  ["./trace/build.mjs", "tools.html"],
]) {
  const output = join(dir, file);
  const build = fileURLToPath(new URL(builder, import.meta.url));
  execFileSync(process.execPath, [build, output, "--pages"]);
  const html = readFileSync(output, "utf8");
  const root = '<html lang="en">';
  if (!html.includes(root)) throw Error("Missing page root in " + file);
  writeFileSync(output, html.replace(root, '<html lang="en" data-hosted>'));
}
const badge = readFileSync(new URL("../docs/ci.svg", import.meta.url), "utf8");
writeFileSync(join(dir, "ci.svg"), badge.replaceAll("\r\n", "\n"));
writeFileSync(join(dir, ".nojekyll"), "");
