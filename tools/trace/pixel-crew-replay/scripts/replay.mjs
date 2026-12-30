import { readFile, writeFile } from "node:fs/promises";
import { report } from "./waits.mjs";
import { waitCard } from "./card.mjs";
import { load } from "./input.mjs";
import { motionCard, motionFile } from "./motion.mjs";
import { parseReplay } from "./parse.mjs";

function fail(error) {
  process.exitCode = 1;
  console.error(JSON.stringify({ error }));
}

async function run(args) {
  const animate = args.includes("--animate");
  const card = args.includes("--card");
  const inputs = args.filter(
    (arg) => !["--zh", "--animate", "--card"].includes(arg),
  );
  const [path] = inputs;
  const example = path === "--example";
  if (
    (animate && card) ||
    inputs.length !== 1 ||
    (!example && (path.startsWith("-") || !/\.(svg|jsonl)$/i.test(path)))
  ) {
    return fail(
      "Expected [--animate|--card] [--zh] FILE.jsonl|FILE.svg|--example",
    );
  }
  let art;
  if (animate || card || example) {
    art = JSON.parse(
      await readFile(new URL("../assets/office.json", import.meta.url), "utf8"),
    );
  }
  const data = example
    ? parseReplay(
        '<svg xmlns="http://www.w3.org/2000/svg"><metadata id="pixel-crew-tools-v1">' +
          JSON.stringify(art.example) +
          "</metadata></svg>",
      )
    : await load(path).catch(() => ({ error: "read" }));
  if (data.error) return fail(data.error);
  const result = report(data);
  if (example) result.example = true;
  if (animate || card) {
    const en = !args.includes("--zh");
    const file = card ? "pixel-crew-waits.svg" : motionFile;
    const svg = card
      ? waitCard(result, art, en)
      : motionCard(data, art, en).svg;
    try {
      await writeFile(file, svg, { flag: "wx", mode: 0o600 });
    } catch (error) {
      return fail(error.code === "EEXIST" ? "exists" : "write");
    }
    result.file = file;
  }
  console.log(JSON.stringify(result));
}

await run(process.argv.slice(2)).catch(() => fail("installation"));
