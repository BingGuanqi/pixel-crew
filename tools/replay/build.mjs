import { readFileSync, writeFileSync } from "node:fs";
import { deepStrictEqual, ok } from "node:assert";
import { readReport } from "./report.js";

const read = (file) =>
  readFileSync(new URL(file, import.meta.url), "utf8").replaceAll("\r\n", "\n");
function recording(path) {
  const report = read(path).match(
    /<details>\n<summary>\d+ [^\n]+<\/summary>[^]*?<\/details>/,
  )?.[0];
  const trace = report && readReport(report);
  ok(trace, "Missing or invalid replay in " + path);
  return trace;
}
const trace = recording("../../README.md");
deepStrictEqual(trace, recording("../../README.zh-CN.md"));
// The desk annotations describe this one published job only.
deepStrictEqual(trace.rows, [
  [
    [2, 14141],
    [47826, 62565],
  ],
  [[14144, 47825]],
  [[14147, 47824]],
]);

// Keep the offline player and office on the same renderer. Wrap the small
// modules separately so private helpers with the same name stay local.
function bundle(file, names) {
  const body = read(file)
    .replace(/^import [^;]+;\n/gm, "")
    .replace(/^export (function |const )/gm, "$1");
  return (
    "const {" +
    names +
    "} = (()=>{\n" +
    body +
    "\nreturn {" +
    names +
    "};})();\n"
  );
}
const script =
  '"use strict";\nconst recording=' +
  JSON.stringify(trace) +
  ";\n" +
  bundle("../../public/art.js", "avatar") +
  bundle(
    "../../public/timing.js",
    "timing, replayDuration, drawTiming, timingSVG",
  ) +
  bundle(
    "../../public/replay.js",
    "mountReplay, timingMarkdown, callsAt, replayPlan, replayStops",
  ) +
  bundle("report.js", "readReport, maxBytes, occupancy, pairs") +
  bundle("card.js", "deskArt, deskCover, stillCover") +
  bundle("share.js", "deskFiles, deskZip") +
  read("desks.js") +
  "\n" +
  read("viewer.js");
const css = read("../../public/office.css").match(
  /^\.callReplay \{[^]*?(?=^\.shareMarkdown textarea)/m,
)?.[0];
ok(css && css.includes(".replayTrack") && !/<\/style|url\(/i.test(css));
ok(!/<\/script/i.test(script));
writeFileSync(
  process.argv[2] || "pixel-crew-replay.html",
  read("viewer.html")
    .replace("/* player styles */", () => css)
    .replace("/* player code */", () => script),
);
