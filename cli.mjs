#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { checkPlans, counts, problem } from "./public/plans.js";
import { spawn } from "node:child_process";
import { runTarget } from "./public/run.js";
import { publicRepo } from "./lib/github.mjs";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { parseArgs } from "node:util";

function usage(error) {
  if (error) console.error(error);
  console.log(`Pixel Crew · local agent office
  pixel-crew [--project DIR] [--data DIR] [--port PORT] [--github OWNER/REPO] [--review RUN_URL] [--open]

  pixel-crew --check-plans FILE

  --check-plans  Validate one scheduler export offline and exit
  --project  Read package.json here (default: installed Pixel Crew)
  --data     Store settings and jobs here (default: ~/.pixel-crew)
  --port     Listen on 127.0.0.1 (default: 4321)
  --github   Read public Actions runs in a separate office (default port 4322)
  --review   Prefill a public GitHub Actions run, attempt or job URL for inspection
  --open     Open the local URL after startup (PIXEL_CREW_NO_OPEN=1 disables it)
  --version  Print the installed Pixel Crew version without starting the server
  --help     Show this help without starting the server

--github ignores CREW_PROJECT and CREW_DATA. Use --project to opt in.
Relative paths start in the directory where you run the command.
Use absolute paths to reopen the same office from another directory.
Press Ctrl+C to stop.`);
  process.exit(error ? 1 : 0);
}

let options;
try {
  options = parseArgs({
    options: {
      "check-plans": { type: "string" },
      project: { type: "string" },
      data: { type: "string" },
      port: { type: "string" },
      github: { type: "string" },
      review: { type: "string" },
      open: { type: "boolean" },
      version: { type: "boolean", short: "v" },
      help: { type: "boolean", short: "h" },
    },
  }).values;
} catch (error) {
  usage(error.message);
}
if (options.help) usage();
if (options.version) {
  console.log(createRequire(import.meta.url)("./package.json").version);
  process.exit(0);
}
if (Number(process.versions.node.split(".")[0]) < 24)
  usage("Please install Node.js 24 or newer.");
if (options["check-plans"] !== undefined) {
  if (Object.keys(options).length !== 1)
    usage("Use --check-plans FILE on its own.");
  const result = await readFile(options["check-plans"], "utf8").then(
    checkPlans,
    () => ({ issue: { kind: "unreadable" } }),
  );
  if (result.issue) {
    console.error(
      problem(result.issue, true) + " / " + problem(result.issue, false),
    );
    process.exitCode = 1;
  } else
    console.log(counts(result.rows, true) + " / " + counts(result.rows, false));
  process.exit(process.exitCode ?? 0);
}
for (const flag of ["data", "project"]) {
  if (options[flag] === "")
    usage(
      `--${flag} needs a non-empty directory path. Supply a path or omit the option. / 请指定目录或省略该选项。`,
    );
}
delete process.env.PIXEL_CREW_GITHUB;
let repo;
if (options.github !== undefined) {
  try {
    repo = publicRepo(options.github);
  } catch (e) {
    usage(e.message);
  }
  if (options.data !== undefined)
    usage(
      "--github uses a dedicated office and cannot be combined with --data.",
    );
  process.env.PIXEL_CREW_GITHUB = repo;
}
const port = options.port ?? process.env.PORT ?? (repo ? "4322" : "4321");
if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
  usage("Port must be an integer from 1 to 65535.");
process.env.PORT = String(Number(port));
// Resolve CLI inputs before the server changes to the installed package.
const project =
  options.project ?? (repo ? undefined : process.env.CREW_PROJECT);
if (!project) delete process.env.CREW_PROJECT;
if (project) process.env.CREW_PROJECT = resolve(project);
else process.env.CREW_BUNDLED_PROJECT = "1";
process.env.CREW_DATA = repo
  ? join(
      homedir(),
      ".pixel-crew-actions",
      ...repo.split("/").map((s) => "repo-" + s),
    )
  : resolve(
      options.data || process.env.CREW_DATA || join(homedir(), ".pixel-crew"),
    );
let fragment = "";
if (options.review !== undefined) {
  const target = runTarget(options.review);
  if (!target?.run)
    usage("Expected a public GitHub Actions run, attempt or job URL.");
  fragment = "#review=" + target.path;
}
await import("./server.mjs");
const url = "http://127.0.0.1:" + Number(port) + fragment;
if (fragment) console.log("Review / 核验链接 " + url);

// The server completes initialization only after claiming the port and data
// directory. Never hand a busy port or a user-supplied URL to the desktop.
if (options.open && process.env.PIXEL_CREW_NO_OPEN !== "1") {
  const [command, ...args] =
    process.platform === "win32"
      ? ["cmd.exe", "/d", "/c", "start", '""', url]
      : [process.platform === "darwin" ? "open" : "xdg-open", url];
  const browser = spawn(command, args, {
    stdio: "ignore",
    windowsHide: true,
    windowsVerbatimArguments: true,
  });
  browser.on("error", () => {}); // A failed spawn also closes with a nonzero code.
  browser.once("close", (code) => {
    if (code !== 0)
      console.error("Open this address manually / 请手动打开 " + url);
  });
  browser.unref();
}
