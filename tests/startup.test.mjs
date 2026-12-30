import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:net";
import { once } from "node:events";
import { spawn, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

test("An occupied port leaves new and existing offices untouched", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "crew startup "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const occupied = createServer();
  occupied.listen(0, "127.0.0.1");
  await once(occupied, "listening");
  t.after(() => {
    if (occupied.listening) occupied.close();
  });
  const port = String(occupied.address().port);
  function attempt() {
    const result = spawnSync(
      process.execPath,
      ["cli.mjs", "--data", home, "--port", port, "--open"],
      {
        env: {
          HOME: home,
          USERPROFILE: home,
          PATH: process.env.PATH,
          PORT: port,
          NODE_OPTIONS:
            "--import=" + pathToFileURL("tools/desktop/opener.mjs").href,
        },
        encoding: "utf8",
        timeout: 10000,
      },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, new RegExp("Port " + port + " is busy"));
    assert.doesNotMatch(result.stdout + result.stderr, /http:\/\//);
    return result.stderr;
  }
  const file = join(home, "jobs.json");
  const original = JSON.stringify({
    jobs: [{ id: "interrupted", status: "running", events: [] }],
    paused: true,
  });
  writeFileSync(file, original);
  const message = attempt();
  assert.equal(readFileSync(file, "utf8"), original);
  assert.deepEqual(readdirSync(home), ["jobs.json"]);
  rmSync(file);
  attempt();
  assert.deepEqual(readdirSync(home), []);
  assert.match(message, /--port [0-9]+/);
  assert.match(message, /端口/);

  // A real retry after the port becomes available still recovers the job.
  writeFileSync(file, original);
  await new Promise((resolve) => occupied.close(resolve));
  const retry = spawn(
    process.execPath,
    ["cli.mjs", "--data", home, "--port", port],
    {
      env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  try {
    const [line] = await once(retry.stdout, "data", {
      signal: AbortSignal.timeout(10000),
    });
    assert.ok(String(line).includes("http://127.0.0.1:" + port));
    const { jobs } = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].id, "interrupted");
    assert.equal(jobs[0].status, "failed");
    assert.equal(jobs[0].events.length, 1);
  } finally {
    if (retry.exitCode === null && retry.signalCode === null) {
      const exit = once(retry, "exit");
      retry.kill();
      await exit;
    }
  }
});

test("Office runtime range agrees with the package and lockfile", async () => {
  const { supportsNode } = await import("../lib/runtime.mjs");
  const pkg = JSON.parse(readFileSync("package.json"));
  const lock = JSON.parse(readFileSync("package-lock.json"));
  assert.equal(pkg.engines.node, "^22.13.0 || >=24");
  assert.equal(lock.packages[""].engines.node, pkg.engines.node);
  for (const version of ["16.14.0", "20.19.0", "22.12.9", "23.11.1"])
    assert.equal(supportsNode(version), false, version);
  for (const version of ["22.13.0", "22.22.0", "24.0.0", "26.1.0"])
    assert.equal(supportsNode(version), true, version);
});

test("An unsupported runtime explains the next step before opening an office", (t) => {
  const home = mkdtempSync(join(tmpdir(), "crew old runtime "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const setup =
    'Object.defineProperty(process.versions, "node", {value:"22.12.0"});Object.defineProperty(process,"version",{value:"v22.12.0"});';
  for (const entry of ["cli.mjs", "server.mjs"]) {
    const result = spawnSync(
      process.execPath,
      ["--import", "data:text/javascript," + encodeURIComponent(setup), entry],
      {
        encoding: "utf8",
        timeout: 10000,
        env: {
          HOME: home,
          USERPROFILE: home,
          CREW_DATA: home,
          PORT: "0",
          PATH: process.env.PATH,
        },
      },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /v22\.12\.0/);
    assert.match(result.stderr, /22\.13\.0/);
    assert.match(result.stderr, /node --version/);
    assert.match(result.stderr, /重新启动/);
    assert.doesNotMatch(result.stderr, /SyntaxError|http:|Error:/);
    assert.equal(result.stdout, "");
    assert.deepEqual(readdirSync(home), []);
  }
});
