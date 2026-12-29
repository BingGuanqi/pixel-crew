import { fileURLToPath } from "node:url";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";

const root = dirname(import.meta.filename);
const library = dirname(
  fileURLToPath(import.meta.resolve("lucide-static/package.json")),
);
const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
// Include icon literals in buttons, navigation tables and template definitions.
const ui = read(join(root, "../public/app.js"));
const literals = new Set([...ui.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]));
const icons = {};
for (const file of readdirSync(join(library, "icons")).sort()) {
  if (file.endsWith(".svg") && literals.has(file.slice(0, -4)))
    icons["/icons/" + file] = read(join(library, "icons", file));
}
for (const [, name] of ui.matchAll(/(?:icon\(|icon: )"([a-z0-9-]+)"/g))
  assert.ok(icons["/icons/" + name + ".svg"], "Missing icon " + name);
for (const [name, content] of Object.entries({
  "lib/icons.json": JSON.stringify(icons, null, 2) + "\n",
  "LUCIDE-LICENSE.txt": read(join(library, "LICENSE")),
})) {
  const dest = join(root, "..", name);
  if (process.argv.includes("--check"))
    assert.ok(
      read(dest) === content,
      "Run node tools/build-icons.mjs to refresh " + name,
    );
  else writeFileSync(dest, content);
}
