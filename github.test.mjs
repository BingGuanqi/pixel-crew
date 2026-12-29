import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, writeFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import test from "node:test";
import assert from "node:assert/strict";
import {
  actionsOverview,
  githubRows,
  githubFeed,
  publicRepo,
} from "./github.mjs";
import { reviewStamp } from "./public/planning.js";
import { reconcile } from "./duties.mjs";

function run(id, fields = {}) {
  return {
    id,
    workflow_id: 17,
    run_number: id,
    run_attempt: 1,
    name: "Build",
    head_repository: { id: 4, full_name: "org/repo" },
    head_branch: "main",
    event: "push",
    status: "completed",
    conclusion: "failure",
    created_at: new Date(id * 1000).toISOString(),
    updated_at: new Date(id * 1000 + 100).toISOString(),
    display_title: "private title",
    actor: { login: "someone" },
    ...fields,
  };
}
test("GitHub results retain the last failure during a new run and distinguish forks, events and retries", () => {
  assert.equal(publicRepo("Org/Repo"), "org/repo");
  for (const value of [
    "org",
    "a/b/c",
    "a/..",
    "https://example.org",
    "org/repo?token",
  ])
    assert.throws(() => publicRepo(value));
  const rows = githubRows("org/repo", [
    run(4, { status: "queued", conclusion: null }),
    run(2),
    run(1, { conclusion: "success" }),
    run(3, { head_repository: { id: 8 } }),
    run(5, { event: "pull_request" }),
    run(6, { head_branch: "release" }),
  ]);
  assert.equal(rows.length, 5);
  assert.equal(rows.filter((r) => r.attention).length, 4);
  assert.equal(rows.filter((r) => r.live).length, 1);
  assert.doesNotMatch(JSON.stringify(rows), /private title|someone/);
  const a = rows.find((r) => r.runId === 2);
  const [b] = githubRows("org/repo", [run(2, { run_attempt: 2 })]);
  assert.equal(a.id, b.id);
  assert.notEqual(reviewStamp(a), reviewStamp(b));
  assert.equal(b.url, "https://github.com/org/repo/actions/runs/2/attempts/2");
  assert.throws(() => githubRows("org/repo", [run(1), {}]));
});
test("Report highlights recent triggers without hiding older failures or changing inbox order", () => {
  const items = githubRows("org/repo", [
    run(1, { head_branch: "old", updated_at: new Date(100000).toISOString() }),
    run(3, {
      head_branch: "release",
      event: "release",
      status: "queued",
      conclusion: null,
    }),
    run(2, { head_branch: "docs", conclusion: "cancelled" }),
    run(4, {
      created_at: new Date(3000).toISOString(),
      run_attempt: 2,
      conclusion: "success",
    }),
  ]);
  const data = { items, github: "org/repo", checked: 1 };
  const brief = actionsOverview(data);
  assert.equal(brief.total, 4);
  assert.equal(brief.attention, 1);
  assert.deepEqual(
    brief.recent.map((r) => r.status),
    ["success", "queued", "cancelled"],
  );
  assert.equal(
    brief.recent[0].url,
    "https://github.com/org/repo/actions/runs/4/attempts/2",
  );
  assert.equal(items[0].runId, 1);
  items.find((i) => i.runId === 3).status = "success";
  assert.equal(brief.recent[1].status, "queued");
  assert.equal(actionsOverview({ ...data, checked: undefined }), undefined);
  assert.equal(actionsOverview({ ...data, items: [] }), undefined);
  assert.equal(actionsOverview({ ...data, github: undefined }), undefined);
});
test("GitHub requests cache results, back off after throttling and never report a stale success", async () => {
  let n = 0,
    now = 0;
  const read = githubFeed(
    "Org/Repo",
    async (url, init) => {
      assert.equal(
        url,
        "https://api.github.com/repos/org/repo/actions/runs?per_page=50",
      );
      assert.equal(init.credentials, "omit");
      assert.deepEqual(Object.keys(init.headers), ["User-Agent"]);
      if (++n === 2) return new Response("", { status: 429 });
      return Response.json({ workflow_runs: [run(n)] });
    },
    () => now,
  );
  const a = await read();
  now += 179999;
  assert.equal(await read(), a);
  assert.equal(n, 1);
  now++;
  await assert.rejects(read);
  now += 300000;
  await assert.rejects(read);
  assert.equal(n, 2);
  now += 600000;
  assert.equal((await read()).rows[0].runId, 3);
});
test("Only opt-in new completed runs dispatch to the current QA owner", async () => {
  const state = {
    staff: [{ id: "staff-4", tools: [], revision: 1 }],
    owners: {},
    receipts: {},
    follow: {},
  };
  const jobs = [];
  const sync = async (runs) => {
    const items = githubRows("org/repo", runs);
    await reconcile(
      state,
      { time: Date.now(), items },
      () => {},
      (_a, r) => jobs.push(r.runId),
    );
    return items[0];
  };
  const first = await sync([run(1)]);
  assert.equal(state.owners[first.id], "staff-4");
  assert.equal(state.receipts[first.id].checked, true);
  assert.deepEqual(jobs, []);
  state.follow[first.id] = { owner: "staff-4", revision: 1, after: first.time };
  await sync([run(2, { status: "in_progress", conclusion: null }), run(1)]);
  assert.deepEqual(jobs, []);
  await sync([run(2)]);
  await sync([run(2)]);
  assert.deepEqual(jobs, [2]);
  state.staff[0].revision++;
  await sync([run(3)]);
  assert.deepEqual(jobs, [2]);
});

test(
  "GitHub CLI mode keeps normal data isolated, binds QA and delivers a report without a model",
  { timeout: 40000 },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "qa check "));
    const pre = join(home, "api.mjs"),
      normal = join(home, "existing");
    writeFileSync(
      pre,
      'globalThis.fetch=async url=>{if(url!=="https://api.github.com/repos/org/repo/actions/runs?per_page=50")throw Error("unexpected URL");return Response.json(' +
        JSON.stringify({
          workflow_runs: [
            run(3, { status: "queued", conclusion: null }),
            run(2),
          ],
        }) +
        ")}",
    );
    const port = 25000 + (process.pid % 3500);
    const url = "http://127.0.0.1:" + port;
    const child = spawn(
      process.execPath,
      [
        "--import",
        pathToFileURL(pre).href,
        "cli.mjs",
        "--port",
        String(port),
        "--github",
        "Org/Repo",
      ],
      {
        env: {
          PATH: process.env.PATH,
          HOME: home,
          USERPROFILE: home,
          CREW_DATA: normal,
        },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    t.after(async () => {
      if (child.exitCode === null && !child.signalCode) {
        const done = once(child, "exit");
        child.kill();
        await done;
      }
      rmSync(home, { recursive: true, force: true, maxRetries: 3 });
    });
    await once(child.stdout, "data");
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const p = await browser.newPage({
      locale: "en-US",
      viewport: { width: 390, height: 840 },
    });
    p.setDefaultTimeout(7500);
    const get = async (path = "/api") => (await fetch(url + path)).json();
    await p.goto(url);
    await p.waitForSelector("#current [data-a=flowops]");
    const items = (await get("/snapshot")).items.filter((r) => r.runId);
    const source = items.find((r) => r.attention);
    const state = await get();
    assert.equal(items.length, 2);
    assert.deepEqual(state.jobs, []);
    assert.equal(state.owners[source.id], "staff-4");
    assert.equal(state.receipts[source.id].checked, true);
    assert.equal(existsSync(normal), false);
    assert.equal(
      existsSync(
        join(home, ".pixel-crew-actions", "repo-org", "repo-repo", "jobs.json"),
      ),
      true,
    );
    await p.click("#current [data-a=flowops]");
    await p.click("[data-a=runops]");
    await p.waitForSelector(".ciBrief");
    assert.deepEqual(await p.locator(".ciBrief a b").allTextContents(), [
      "queued",
      "failure",
    ]);
    const link = p.locator(".ciBrief a").first();
    assert.equal(
      await link.getAttribute("href"),
      "https://github.com/org/repo/actions/runs/3/attempts/1",
    );
    assert.equal(await link.getAttribute("rel"), "noreferrer noopener");
    assert.equal(
      await p.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth),
      true,
    );
    await p.locator(".ciBrief + details summary").click();
    assert.ok(
      (await p.innerText(".ciBrief + details pre")).includes(source.url),
    );
    await p.click("[data-a=accept]");
    await p.waitForSelector("dialog", { state: "hidden" });
    const [job] = (await get()).jobs;
    assert.equal(job.status, "complete");
    assert.equal(job.calls, undefined);
    assert.ok(job.review.result.includes(source.url));
    assert.doesNotMatch(job.review.result, /private title|someone/);
    await p.click("[data-a=view1]");
    await p
      .locator('[data-a="item' + source.id + '"]')
      .first()
      .click();
    assert.equal(
      await p.locator("dialog a[href*='/actions/runs/']").getAttribute("href"),
      source.url,
    );
    await p.click('[data-a="seen' + source.id + '"]');
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.equal((await get()).seen[source.id], reviewStamp(source));
  },
);
