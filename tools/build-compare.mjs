import { readFileSync, writeFileSync } from "node:fs";
const source = (path) =>
  readFileSync(new URL(path, import.meta.url), "utf8").replaceAll("\r\n", "\n");
const scripts = ["../public/art.js", "../public/manifest-diff.js"].map((path) =>
  source(path).replace(/^export function /gm, "function "),
);
let html = source("compare.html");
if (["--pages", "--desktop"].includes(process.argv[3])) {
  // Bundle only the fields used in this review. No fetch or URL input.
  const {
    name,
    version,
    scripts: commands,
    dependencies,
    devDependencies,
  } = JSON.parse(source("../package.json"));
  const project = JSON.stringify({
    name,
    version,
    scripts: commands,
    dependencies,
    devDependencies,
  });
  scripts.push(
    "/*\n" + source("../LICENSE") + "*/",
    source("replay/desks.js").split("function portrait(")[0],
    "const bundledProject = " +
      JSON.stringify(project).replaceAll("<", "\\u003c") +
      ";",
    source("handoff.js"),
  );
  html = html.replace("</style>", () => source("handoff.css") + "\n</style>");
}
scripts.push(source("compare.js"));
const script = scripts.join("\n");
if (/<\/script/i.test(script)) throw Error("Unexpected closing tag");
writeFileSync(
  process.argv[2] || "pixel-crew-compare.html",
  html.replace("/* offline bundle */", () => script),
);
