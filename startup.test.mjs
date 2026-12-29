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
