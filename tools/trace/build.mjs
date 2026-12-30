import { readFileSync, writeFileSync } from "node:fs";
import { parseReplay } from "./pixel-crew-replay/scripts/parse.mjs";
import { ok } from "node:assert";
const read = (p) =>
  readFileSync(new URL(p, import.meta.url), "utf8").replaceAll("\r\n", "\n");
function part(path, end) {
  const body = read(path)
    .split(end)[0]
    .replace(/^import [^;]+;\n/gm, "")
    .replace(/^export /gm, "");
  if (end) ok(read(path).includes(end));
  return body;
}
const example = parseReplay(read("../../docs/tool-replay.svg").trim());
ok(
  example.peak === 3 &&
    example.elapsed === 106 &&
    example.overlap === 51 &&
    example.spans.length === 7,
);
// Bring only the reviewed relative data into the player, never the image markup.

const script = [
  '"use strict";',
  part("../../public/art.js"),
  part("../replay/desks.js", "function portrait("),
  part("../replay/card.js", "function deskCover("),
  part("pixel-crew-replay/scripts/parse.mjs"),
  part("pixel-crew-replay/scripts/motion.mjs").trimStart(),
  "const exampleData=" + JSON.stringify(example) + ";",
  read("viewer.js"),
].join("\n");
ok(!/<\/script/i.test(script));
writeFileSync(
  process.argv[2] || "pixel-crew-tools.html",
  read("index.html").replace("/* bundle */", () => script),
);
