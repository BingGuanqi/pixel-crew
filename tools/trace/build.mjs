import { readFileSync, writeFileSync } from "node:fs";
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
const script = [
  '"use strict";',
  part("../../public/art.js"),
  part("../replay/desks.js", "function portrait("),
  part("../replay/card.js", "function deskCover("),
  part("parse.js"),
  read("viewer.js"),
].join("\n");
ok(!/<\/script/i.test(script));
writeFileSync(
  process.argv[2] || "pixel-crew-tools.html",
  read("index.html").replace("/* bundle */", () => script),
);
