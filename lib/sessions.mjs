import { readFileSync } from "node:fs";

function source(path) {
  return readFileSync(
    new URL("../" + path, import.meta.url),
    "utf8",
  ).replaceAll("\r\n", "\n");
}

// Use the same offline document for Pages, localhost and Save offline.
// Build only from shipped files. A log never goes through the server.
export function sessionsPage() {
  const script = [
    '"use strict";',
    "/* " + source("LICENSE") + " */",
    source("public/art.js"),
    source("tools/replay/desks.js").split("function portrait(")[0],
    source("tools/trace/pixel-crew-replay/scripts/parse.mjs").split(
      "const marker =",
    )[0],
    source("public/session-photo.js"),
    source("public/sessions.js"),
  ]
    .join("\n")
    .replace(/^export /gm, "");
  return source("public/sessions.html").replace("/* bundle */", () => script);
}
