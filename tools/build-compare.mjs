import { readFileSync, writeFileSync } from "node:fs";
const source = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const files = ["../public/art.js", "../public/manifest-diff.js", "compare.js"];
const script = files
  .map((path) => source(path).replace(/^export function /gm, "function "))
  .join("\n");
if (/<\/script/i.test(script)) throw Error("Unexpected closing tag");
const html = source("compare.html").replace(
  "/* offline bundle */",
  () => script,
);
writeFileSync(process.argv[2] || "pixel-crew-compare.html", html);
