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

const hosted = ["--pages", "--desktop"].includes(process.argv[3]);
const script = [
  '"use strict";',
  part("../../public/art.js"),
  part("../replay/desks.js", "function portrait("),
  part("../replay/card.js", "function deskCover("),
  part("pixel-crew-replay/scripts/parse.mjs"),
  part("pixel-crew-replay/scripts/motion.mjs").trimStart(),
  "const exampleData=" + JSON.stringify(example) + ";",
  hosted ? "/*\n" + read("../../LICENSE") + "*/\n" + read("links.js") : "",
  hosted ? part("../replay/share.js", "function deskFiles(") : "",
  hosted ? read("kit.js") : "",
  read("viewer.js"),
].join("\n");
ok(!/<\/script/i.test(script));
let page = read("index.html");
if (hosted) {
  page = page
    .replace("<!-- link panel -->", () => read("links.html"))
    .replace("</style>", () => read("kit.css") + "\n</style>")
    .replace("</main>", () => "</main>\n" + read("kit.html"))
    .replace(
      "<!-- office -->",
      '<a id="officeHome"></a><a id="toolRepo" href="https://github.com/BingGuanqi/pixel-crew">GitHub ↗</a>',
    )
    .replace(
      "<!-- local files -->",
      `<div class="line" id="fileNote">
       <button id="makeKit" hidden></button><small id="localHint"></small>
       <a id="offline" href="https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-tools.html"></a>
    </div>`,
    );
}
writeFileSync(
  process.argv[2] || "pixel-crew-tools.html",
  page.replace("/* bundle */", () => script),
);
