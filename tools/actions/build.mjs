import { readFileSync, writeFileSync } from "node:fs";
const read = (name) =>
  readFileSync(new URL(name, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const bundle = [
  "/*\n" + read("../../LICENSE") + "*/",
  "const avatar=(()=>{" +
    read("../../public/art.js").replace(
      "export function avatar",
      "function avatar",
    ) +
    ";return avatar})();",
  "const {room,desk}=(()=>{" +
    read("../../public/office.js")
      .replace(/^import .*$/m, "")
      .replaceAll("export function ", "function ") +
    ";return {room,desk}})();",
  "const officeVersion=" +
    JSON.stringify(JSON.parse(read("../../package.json")).version) +
    ";",
  read("../../public/github-wait.js").replace("export function ", "function "),
  read("../../public/job-spans.js").replaceAll("export function ", "function "),
  read("../../public/run.js").replaceAll("export function ", "function "),
  read("../../timeline/replay.mjs").replaceAll("export function ", "function "),
  read("graphic.js"),
  read("lanes.js"),
  read("runner.js"),
  read("attempts.js"),
  read("links.js"),
  read("board.js"),
  read("card.js"),
].join("\n");
if (/<\/script/i.test(bundle)) throw Error("Unexpected script end");
writeFileSync(
  process.argv[2] || "pixel-crew-actions.html",
  read("board.html")
    .replace("<!-- repository badge -->", () =>
      process.argv[3] === "--pages"
        ? read("badge.html").replace(
            "{{image}}",
            () =>
              "data:image/svg+xml," +
              encodeURIComponent(read("../../docs/ci.svg")),
          )
        : "",
    )
    .replace("/* bundle */", () => bundle),
);
