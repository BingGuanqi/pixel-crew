// Regenerate the GitHub covers with node tools/replay/cover.mjs.
// Only the bundled pixel art and the public four-call recording are used.
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { deskArt, deskCover, stillCover } from "./card.js";
import { chromium } from "playwright";
import { readReport } from "./report.js";

const file = (name) => new URL(name, import.meta.url);
const read = (name) =>
  readFileSync(file(name), "utf8").replaceAll("\r\n", "\n");

async function artwork() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ offline: true });
    await page.addScriptTag({
      content: read("../../public/art.js").replace(
        "export function avatar",
        "function avatar",
      ),
    });
    await page.addScriptTag({ content: read("desks.js") });
    return await page.evaluate(deskArt, [4, 5, 6]);
  } finally {
    await browser.close();
  }
}

const art = await artwork();
for (const lang of ["en", "zh"]) {
  const en = lang === "en";
  const md = read(en ? "../../README.md" : "../../README.zh-CN.md");
  const report = md.match(
    /<details>\n<summary>\d+ [^\n]+<\/summary>[^]*?<\/details>/,
  )?.[0];
  const trace = report && readReport(report);
  assert(
    trace &&
      trace.rows.length === 3 &&
      trace.count === 4 &&
      trace.overlap === 33677,
  );
  const path = "../../docs/shift-" + lang + ".svg";
  const result = deskCover(trace, art, en, true);
  // An embedded SVG may see a different motion preference than its host.
  // Let the README choose a version with no animation rules at all.
  const still = stillCover(result);
  for (const [target, content] of [
    [path, result],
    [path.replace(".svg", "-still.svg"), still],
  ]) {
    if (process.argv.includes("--check"))
      assert(read(target) === content, "Regenerate " + target);
    else writeFileSync(file(target), content);
  }
}
