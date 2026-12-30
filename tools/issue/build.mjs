// Build a static page with the same GitHub reader and goal format as the office.
import { readFileSync, writeFileSync } from "node:fs";

const source = (path) =>
  readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const { version } = JSON.parse(source("../../package.json"));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Unexpected version");
const script = [
  "/*\n" + source("../../LICENSE") + "*/",
  '"use strict";',
  source("../../public/art.js"),
  source("../../public/issue.js"),
  source("../replay/desks.js").split("function portrait(")[0],
  source("brief.js"),
]
  .join("\n")
  .replace(/^export /gm, "");
if (/<\/script/i.test(script)) throw Error("Unexpected closing tag");
writeFileSync(
  process.argv[2],
  source("page.html")
    .replace("{{version}}", version)
    .replace("/* bundle */", () => script),
);
