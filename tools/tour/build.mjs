// Build the self-contained public tour from the same trace as the README.
import { readFileSync, writeFileSync } from "node:fs";
import { deepStrictEqual, ok } from "node:assert/strict";
import { readReport } from "../replay/report.js";
const read = (path) =>
  readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const { version } = JSON.parse(read("../../package.json"));
ok(/^\d+\.\d+\.\d+$/.test(version));
const command =
  "npx https://github.com/BingGuanqi/pixel-crew/releases/download/v" +
  version +
  "/pixel-crew.tgz --open";
function check(file) {
  const text = read("../../" + file);
  ok(text.includes(command));
  for (const quote of [
    "The startup script is `start`.",
    "Click Create snapshot → Run → Approve.",
    "The combined onboarding tip was not supplied.",
  ])
    ok(text.includes("> " + quote));
  const block = text.match(
    /<details>\n<summary>\d+ [^\n]+<\/summary>[^]*?<\/details>/,
  )?.[0];
  ok(block);
  return readReport(block);
}
const trace = check("README.md");
deepStrictEqual(trace, check("README.zh-CN.md"));
deepStrictEqual(trace, {
  elapsed: 62567,
  overlap: 33677,
  count: 4,
  rows: [
    [
      [2, 14141],
      [47826, 62565],
    ],
    [[14144, 47825]],
    [[14147, 47824]],
  ],
});
const artwork = read("../../public/art.js").replace(
  "export function avatar",
  "function avatar",
);
const desks = read("../replay/desks.js").split("function portrait(")[0];
const js = [
  "/*\n" + read("../../LICENSE") + "*/",
  '"use strict";',
  "const trace=" + JSON.stringify(trace) + ";",
  artwork,
  desks,
  read("tour.js"),
].join("\n");
ok(!/<\/script/i.test(js));
const html = read("page.html")
  .replace("/* scripts */", () => js)
  .replaceAll("{{command}}", command)
  .replaceAll("{{version}}", version);
writeFileSync(process.argv[2] || "pixel-crew-tour.html", html);
