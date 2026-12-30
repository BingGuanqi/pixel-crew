// Run from a fresh source ZIP with Node 24, before installing anything.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

async function withOffice(home, check) {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = String(socket.address().port);
  await new Promise((resolve) => socket.close(resolve));

  // Only contact the office after our own CLI confirms it owns this port.
  const url = "http://127.0.0.1:" + port;
  const cli = fileURLToPath(new URL("../cli.mjs", import.meta.url));
  const child = spawn(process.execPath, [cli, "--port", port, "--data", home], {
    cwd: home,
    env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
    stdio: ["ignore", "pipe", "inherit"],
    timeout: 30000,
  });
  const closed = once(child, "close");
  const lines = createInterface({ input: child.stdout });
  try {
    const first = await lines[Symbol.asyncIterator]().next();
    assert.equal(
      first.value,
      "Pixel Crew " + url,
      "CLI did not open the temporary office",
    );
    await check(async (data) => {
      const response = await fetch(url + "/api", {
        method: data ? "POST" : "GET",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        signal: AbortSignal.timeout(8000),
      });
      assert.equal(response.status, 200, data?.action ?? "Read jobs");
      return response.json();
    });
  } finally {
    lines.close();
    child.kill();
    await closed;
  }
}

test("Dispatch, approve and reopen one local project snapshot", async (t) => {
  const home = mkdtempSync(join(tmpdir(), "pixel crew "));
  t.after(() => rmSync(home, { recursive: true, force: true, maxRetries: 3 }));
  const order = {
    action: "add",
    workflow: "daily",
    language: "en",
    goal: "Snapshot",
    at: Date.now(),
    requestId: randomUUID(),
  };

  let saved;
  await withOffice(home, async (api) => {
    assert.deepEqual((await api()).jobs, []);
    let state = await api(order);
    const deadline = Date.now() + 10000;
    while (
      ["queued", "running"].includes(state.jobs[0]?.status) &&
      Date.now() < deadline
    ) {
      await delay(50);
      state = await api();
    }
    assert.equal(state.jobs.length, 1);
    const [job] = state.jobs;
    assert.equal(job.status, "review");
    assert.equal(job.requestId, order.requestId);
    assert.equal(job.review.pass, true);
    assert.match(job.review.result, /pixel-crew/);
    assert.equal(state.approvedScripts, undefined);
    t.diagnostic("Delivered pixel-crew for review. No approval yet.");

    saved = await api({ action: "accept", id: job.id });
    assert.equal(saved.jobs[0].status, "complete");
    assert.deepEqual(saved.jobs[0].review, job.review);
    assert.equal(saved.approvedScripts.id, job.id);
    assert.deepEqual(saved.approvedScripts.names, ["start", "test"]);
    t.diagnostic("Approved the snapshot. Found script names start and test.");
  });

  await withOffice(home, async (api) => {
    assert.notEqual((await api()).generation, saved.generation);
    const reopened = await api({ action: "refresh" });
    assert.deepEqual(reopened.jobs, saved.jobs);
    assert.deepEqual(reopened.approvedScripts, saved.approvedScripts);
    // A repeated submission after a lost response must return the same job.
    assert.deepEqual((await api(order)).jobs, saved.jobs);
    t.diagnostic(
      "Restarted and retried the original request. Still one approved job.",
    );
  });
});
