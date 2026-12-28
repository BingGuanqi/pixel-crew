#!/usr/bin/env node
import { homedir } from "node:os";
import { resolve, join } from "node:path";
import { parseArgs } from "node:util";

function usage(error) {
  if (error) console.error(error);
  console.log(`Pixel Crew · local agent office
  pixel-crew [--project DIR] [--data DIR] [--port PORT]

  --project  Read package.json here (default: installed Pixel Crew)
  --data     Store settings and jobs here (default: ~/.pixel-crew)
  --port     Listen on 127.0.0.1 (default: 4321)
  --help     Show this help without starting the server

Options override CREW_PROJECT, CREW_DATA and PORT. Press Ctrl+C to stop.`);
  process.exit(error ? 1 : 0);
}

let options;
try {
  options = parseArgs({
    options: {
      project: { type: "string" },
      data: { type: "string" },
      port: { type: "string" },
      help: { type: "boolean", short: "h" },
    },
  }).values;
} catch (error) {
  usage(error.message);
}
if (options.help) usage();
if (Number(process.versions.node.split(".")[0]) < 24)
  usage("Please install Node.js 24 or newer.");
const port = options.port ?? process.env.PORT ?? "4321";
if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535)
  usage("Port must be an integer from 1 to 65535.");
process.env.PORT = String(Number(port));
// Resolve CLI inputs before the server changes to the installed package.
const project = options.project ?? process.env.CREW_PROJECT;
if (project) process.env.CREW_PROJECT = resolve(project);
else process.env.CREW_BUNDLED_PROJECT = "1";
process.env.CREW_DATA = resolve(
  options.data || process.env.CREW_DATA || join(homedir(), ".pixel-crew"),
);
await import("./server.mjs");
