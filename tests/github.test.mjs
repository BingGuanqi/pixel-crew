import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { once } from "node:events";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "playwright";
import test from "node:test";
import assert from "node:assert/strict";
import {
  actionsOverview,
  inspectAttempt,
  githubRows,
  githubFeed,
  publicRepo,
} from "../lib/github.mjs";
import { reviewGoal } from "../public/attempt.js";
import { reviewStamp, draftRoute } from "../public/planning.js";
import { followPoint, reconcile } from "../lib/duties.mjs";

const check = {
  id: 11,
  run_id: 2,
  run_attempt: 1,
  name: "Windows <job>",
  conclusion: "failure",
  runner_name: "private runner",
  html_url: "https://invalid.example",
  steps: [
    { name: "other step", number: 1, conclusion: "success" },
    { name: "npm test", number: 7, conclusion: "failure" },
  ],
};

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
test("Follow each observed GitHub attempt once across pauses, restarts and timestamp ties", async () => {
  for (const legacy of [false, true]) {
    let state = {
      staff: [{ id: "staff-4", revision: 1, tools: [] }],
      owners: {},
      receipts: {},
      follow: {},
    };
    const sent = [];
    let saved;
    const save = () => {
      saved = structuredClone(state);
    };
    async function sync(id, attempt, updated, fields = {}) {
      const items = githubRows("org/repo", [
        run(id, {
          run_attempt: attempt,
          updated_at: new Date(updated * 1000).toISOString(),
          ...fields,
        }),
      ]);
      await reconcile(
        state,
        { time: Date.now(), items },
        save,
        (agent, row, receipt) => {
          assert.equal(agent.id, "staff-4");
          assert.equal(receipt.results[0].value.schedule, row.summary);
          sent.push([row.runId, row.attempt]);
        },
      );
      return items[0];
    }
    const first = await sync(1, 1, 10);
    state.follow[first.id] = {
      owner: "staff-4",
      revision: 1,
      ...(legacy ? { after: first.time } : followPoint(first)),
    };
    await sync(1, 1, 11);
    assert.deepEqual(sent, []);
    state.paused = true;
    await sync(1, 2, 11);
    assert.deepEqual(sent, []);
    assert.equal(state.receipts[first.id].sourceTime, 11000);
    state.paused = false;
    await sync(1, 2, 11);
    state = structuredClone(saved);
    await sync(1, 2, 11);
    await sync(1, 2, 13);
    await sync(1, 1, 14);
    await sync(2, 1, 11);
    await sync(1, 3, 20);
    await sync(2, 1, 21);
    await sync(3, 1, 21, { created_at: run(2).created_at });
    assert.deepEqual(sent, [
      [1, 2],
      [2, 1],
      [3, 1],
    ]);
    state.staff[0].revision++;
    await sync(3, 2, 22);
    assert.equal(sent.length, 3);
  }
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
    const retryFlag = join(home, "retry");
    const retry = run(2, { run_attempt: 2 });
    writeFileSync(
      pre,
      `
      import { existsSync } from "node:fs";
      const clock = Date.now;
      const retried = () => existsSync(${JSON.stringify(retryFlag)});
      Date.now = () => clock() + (retried() ? 190000 : 0);
      ` +
        'globalThis.fetch=async url=>{if(url==="https://api.github.com/repos/org/repo/actions/runs/2/attempts/1/jobs?per_page=100")return Response.json(' +
        JSON.stringify({
          total_count: 2,
          jobs: [
            {
              ...check,
              status: "completed",
              started_at: "2026-01-01T00:00:07Z",
              completed_at: "2026-01-01T00:00:10Z",
            },
            {
              ...check,
              id: 12,
              name: "Mac",
              status: "completed",
              started_at: "2026-01-01T00:00:00Z",
              completed_at: "2026-01-01T00:00:03Z",
              conclusion: "cancelled",
              steps: [],
            },
          ],
        }) +
        ');if(url!=="https://api.github.com/repos/org/repo/actions/runs?per_page=50")throw Error("unexpected URL");if (retried()) return Response.json(' +
        JSON.stringify({ workflow_runs: [retry] }) +
        ");return Response.json(" +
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
    await p.click("#inspectAttempt");
    await p.waitForSelector(".ciJobs a");
    const results = await p.innerText(".ciJobs");
    assert.match(results, /Step 7 · npm test/);
    assert.match(results, /Longest gap 4 s/);
    assert.deepEqual(
      await p.locator(".ciTiming a").evaluateAll((a) => a.map((el) => el.href)),
      [12, 11].map(
        (id) => "https://github.com/org/repo/actions/runs/2/job/" + id,
      ),
    );
    assert.match(results, /No steps reported/);
    assert.match(results, /Windows <job>/);
    assert.equal(await p.locator(".ciJobs job").count(), 0);
    assert.equal(
      await p.locator(".ciBrief a").first().getAttribute("href"),
      "https://github.com/org/repo/actions/runs/2/job/11",
    );
    assert(
      await p
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    );
    await p.click(".ciJobs button");
    const goal = await p.inputValue("#dispatch textarea");
    assert.match(goal, /attempts\/1/);
    assert.match(goal, /Step 7 · npm test/);
    assert.match(goal, /Before the gap · Mac .*job\/12/);
    assert.match(goal, /After the gap · Windows <job> .*job\/11/);
    assert.match(goal, /Longest gap 4 s/);
    assert.doesNotMatch(goal, /private runner|other step|invalid.example/);
    assert.equal(await p.isChecked("#useTools"), false);
    assert.equal(await p.inputValue("#picks select"), "staff-4");
    assert.equal((await get()).jobs.length, 1);
    await p.click("#dispatch [data-a=close]");
    const openItem = () =>
      p
        .locator('[data-a="item' + source.id + '"]')
        .first()
        .click();
    await openItem();
    await p.click('[data-a="seen' + source.id + '"]');
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.equal((await get()).seen[source.id], reviewStamp(source));
    await fetch(url + "/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pause", paused: true }),
    });
    await openItem();
    await p.click('[data-a^="escalate"]');
    assert.match(await p.innerText(".draftNote"), /Attempt 1/);
    assert.match(await p.inputValue("#dispatch textarea"), /attempts\/1/);
    await p.click("#dispatch .primary");
    await p.waitForSelector("dialog .jobGoal");
    const pinned = (await get()).jobs.at(-1);
    assert.equal(pinned.status, "queued");
    assert.equal(pinned.sourceStamp, reviewStamp(source));
    assert.equal(pinned.evidence[0].value.schedule, source.summary);

    // A second failure reopens the same inbox item even with identical dates.
    const refresh = async (pending) => {
      const response = await fetch(url + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh" }),
      });
      assert.equal(response.status, 200);
      await p.goto("about:blank");
      await p.goto(url + "/#inbox");
      await p.waitForSelector(".filters .primary");
      assert.equal(
        await p.locator('[data-a="item' + source.id + '"]').count(),
        pending ? 1 : 0,
      );
      if (!pending) await p.click("[data-a=view1]");
      await openItem();
      const rows = (await get("/snapshot")).items.filter((r) => r.runId);
      assert.equal(rows.length, 1);
      assert.equal(rows[0].id, source.id);
      assert.equal(rows[0].attention, true);
      assert.equal(
        await p
          .locator("dialog a[href*='/actions/runs/']")
          .getAttribute("href"),
        "https://github.com/org/repo/actions/runs/2/attempts/2",
      );
      return rows[0];
    };
    writeFileSync(retryFlag, "1");
    const mark = p.locator('[data-a="seen' + source.id + '"]');
    const second = await refresh(true);
    assert.equal(await mark.getAttribute("data-mark"), "true");
    assert.notEqual((await get()).seen[source.id], reviewStamp(second));
    await mark.click();
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.equal((await get()).seen[source.id], reviewStamp(second));
    await refresh(false);
    assert.equal(await mark.getAttribute("data-mark"), "false");
  },
);

test(
  "A queued QA handoff and its revision keep the selected GitHub attempt",
  { timeout: 30000 },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "qa-queue-"));
    const pre = join(home, "api.mjs"),
      flag = join(home, "second");
    writeFileSync(
      pre,
      `
    import { existsSync, appendFileSync } from 'node:fs';
    const clock=Date.now;
    const switched=()=>existsSync(${JSON.stringify(flag)});
    const expired=()=>existsSync(${JSON.stringify(flag + ".expired")});
    Date.now=()=>clock()+(expired()?380000:switched()?190000:0);
    globalThis.fetch=async (url,options)=>{
      if(String(url)==="http://127.0.0.1:1234/v1/chat/completions"){
        const input=JSON.parse(options.body).messages[0].content;
        appendFileSync(${JSON.stringify(flag + ".calls")},"x");
        const text=input.includes("attempts/2")?"retry":input.includes("attempts/1")?"original":"missing";
        return Response.json({choices:[{message:{content:JSON.stringify({text})}}]});
      }
      if(url!=="https://api.github.com/repos/org/repo/actions/runs?per_page=50")throw Error("unexpected URL");
      return Response.json({workflow_runs:expired()?[]:[switched()? ${JSON.stringify(run(2, { run_attempt: 2, conclusion: "success" }))}:${JSON.stringify(run(2))}]});
    }
  `,
    );
    const port = 29000 + (process.pid % 1900);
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
        "org/repo",
      ],
      {
        env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home },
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
    const read = async (path = "/api") => (await fetch(url + path)).json();
    const send = async (body, code = 200) => {
      const res = await fetch(url + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      assert.equal(res.status, code, data.error);
      return data;
    };
    const done = async () => {
      for (let n = 0; n < 80; n++) {
        const job = (await read()).jobs.at(-1);
        if (!["running", "queued"].includes(job.status)) return job;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw Error("No delivery");
    };
    const state = await send({ action: "pause", paused: true });
    const agent = state.staff.find((a) => a.id === "staff-4");
    const updated = await send({
      action: "saveStaff",
      id: agent.id,
      revision: agent.revision,
      employee: { ...agent, provider: "local-1234", model: "test" },
    });
    const owner = updated.staff.find((a) => a.id === agent.id);
    const source = (await read("/snapshot")).items.find((r) => r.runId === 2);
    const work = {
      action: "add",
      at: Date.now(),
      goal: "Review this CI result",
      team: [{ id: owner.id, revision: owner.revision }],
      useTools: true,
      sourceId: source.id,
      sourceStamp: reviewStamp(source),
    };
    await send(work);
    writeFileSync(flag, "1");
    await send({ action: "refresh" });
    const retry = (await read("/snapshot")).items.find(
      (r) => r.id === source.id,
    );
    assert.equal(retry.attempt, 2);
    const paused = await read();
    assert.equal(paused.jobs.length, 1);
    const [queued] = paused.jobs;
    assert.equal(queued.status, "queued");
    assert.equal(queued.sourceStamp, work.sourceStamp);
    assert.equal(existsSync(flag + ".calls"), false);
    await send({ action: "pause", paused: false });
    const first = await done();
    assert.equal(first.id, queued.id);
    assert.equal(first.calls.length, 1);
    assert.equal(readFileSync(flag + ".calls", "utf8"), "x");
    assert.equal(first.sourceStamp, work.sourceStamp);
    assert.equal(first.evidence[0].value.attempt, 1);
    assert.match(first.evidence[0].value.schedule, /attempts\/1$/);
    assert.equal(first.answer, "original");
    assert.equal(first.evidence[0].value.status, "failure");
    assert.equal(draftRoute(first, updated, [retry]), null);
    await send(
      {
        action: "inspectAttempt",
        id: source.id,
        sourceStamp: work.sourceStamp,
      },
      409,
    );
    await send(work, 409);
    await send({ ...work, sourceStamp: undefined }, 409);
    await send({
      ...work,
      parent: first.id,
      feedback: "Please explain the evidence.",
    });
    assert.equal((await done()).answer, "original");
    await send({ ...work, sourceStamp: reviewStamp(retry) });
    const second = await done();
    assert.equal(second.answer, "retry");
    writeFileSync(flag + ".expired", "1");
    await send({ action: "refresh" });
    assert.equal(
      (await read("/snapshot")).items.some((r) => r.runId),
      false,
    );
    await send({
      ...work,
      sourceStamp: reviewStamp(retry),
      parent: second.id,
      feedback: "Check the archived run.",
    });
    assert.equal((await done()).answer, "retry");
  },
);

test(
  "Paused CI follow-up survives a restart and leaves cancelled and transferred work alone",
  { timeout: 30000 },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "qa-resume-"));
    const pre = join(home, "requests.mjs");
    const input = join(home, "run.json");
    const port = 25000 + (process.pid % 1000);
    const base = "http://127.0.0.1:" + port;
    let step = 0;
    const publish = (attempt, updated = 10) => {
      writeFileSync(
        input,
        JSON.stringify({
          step: ++step,
          row: run(2, {
            run_attempt: attempt,
            updated_at: new Date(updated * 1000).toISOString(),
          }),
        }),
      );
    };
    publish(1);
    writeFileSync(
      pre,
      `
    import {readFileSync} from 'node:fs';
    const read=()=>JSON.parse(readFileSync(${JSON.stringify(input)},'utf8'));
    const clock=Date.now;
    Date.now=()=>clock()+read().step*190000;
    globalThis.fetch=async(url,options)=>{
      if(String(url)==="http://127.0.0.1:1234/v1/chat/completions"){
        const prompt=JSON.parse(options.body).messages[0].content;
        const text=prompt.includes("attempts/2")?"second":prompt.includes("attempts/5")?"fifth":"unexpected";
        return Response.json({choices:[{message:{content:JSON.stringify({text})}}]});
      }
      if(url!=="https://api.github.com/repos/org/repo/actions/runs?per_page=50")throw Error("unexpected URL");
      return Response.json({workflow_runs:[read().row]});
    }
  `,
    );
    const api = async (body) => {
      const response = await fetch(
        base + "/api",
        body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {},
      );
      const data = await response.json();
      assert.equal(response.status, 200, data.error);
      return data;
    };
    const refresh = () => api({ action: "refresh" });
    let child;
    async function stop() {
      if (child && child.exitCode === null && !child.signalCode) {
        const done = once(child, "exit");
        child.kill();
        await done;
      }
    }
    t.after(async () => {
      await stop();
      rmSync(home, { recursive: true, force: true, maxRetries: 3 });
    });
    async function start() {
      child = spawn(
        process.execPath,
        [
          "--import",
          pathToFileURL(pre).href,
          "cli.mjs",
          "--port",
          String(port),
          "--github",
          "org/repo",
        ],
        {
          env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
          stdio: ["ignore", "pipe", "inherit"],
        },
      );
      await once(child.stdout, "data", { signal: AbortSignal.timeout(8000) });
      return refresh();
    }
    const state = await start();
    const [source] = githubRows("org/repo", [run(2)]);
    const id = source.id;
    const owner = state.owners[id];
    const person = state.staff.find((a) => a.id === owner);
    const updated = await api({
      action: "saveStaff",
      id: owner,
      revision: person.revision,
      employee: { ...person, provider: "local-1234", model: "test" },
    });
    const revision = updated.staff.find((a) => a.id === owner).revision;
    const follow = { action: "follow", id, owner, revision };
    assert.equal((await api(follow)).follow[id].github.attempt, 1);
    await api({ action: "pause", paused: true });
    publish(2);
    assert.equal((await refresh()).jobs.length, 0);
    await stop();
    const paused = await start();
    assert.ok(paused.paused);
    assert.equal(paused.jobs.length, 0);
    await api({ action: "pause", paused: false });
    await refresh();
    async function delivery(index) {
      for (let n = 0; n < 100; n++) {
        const data = await api();
        if (data.jobs[index]?.status === "review") return data;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      assert.fail("Missing CI review");
    }
    const result = await delivery(0);
    assert.equal(result.jobs.length, 1);
    const [job] = result.jobs;
    assert.ok(job.automatic);
    assert.equal(job.status, "review");
    assert.equal(job.answer, "second");
    assert.equal(job.calls.length, 1);
    assert.equal(
      job.sourceStamp,
      reviewStamp(
        githubRows("org/repo", [
          run(2, { run_attempt: 2, updated_at: new Date(10000).toISOString() }),
        ])[0],
      ),
    );
    await stop();
    publish(2, 12);
    assert.equal((await start()).jobs.length, 1);
    await api({ action: "pause", paused: true });
    publish(3, 13);
    await refresh();
    await api({ ...follow, action: "unfollow" });
    await api({ action: "pause", paused: false });
    assert.equal((await refresh()).jobs.length, 1);
    await api(follow);
    const other = updated.staff.find((a) => a.id !== owner);
    const prepared = await api({
      action: "saveStaff",
      id: other.id,
      revision: other.revision,
      employee: { ...other, provider: "local-1234", model: "test", tools: [] },
    });
    const next = prepared.staff.find((a) => a.id === other.id);
    const moved = await api({
      action: "transfer",
      id,
      owner: other.id,
      priorOwner: owner,
    });
    assert.equal(moved.follow[id], undefined);
    publish(4, 14);
    assert.equal((await refresh()).jobs.length, 1);
    await api({ ...follow, owner: next.id, revision: next.revision });
    publish(5, 15);
    await refresh();
    await refresh();
    const reassigned = await delivery(1);
    assert.deepEqual(
      reassigned.jobs.map((j) => j.team[0].id),
      [owner, next.id],
    );
    const latest = reassigned.jobs[1];
    assert.equal(latest.status, "review");
    assert.equal(latest.calls.length, 1);
    assert.equal(latest.answer, "fifth");
    assert.match(latest.evidence[0].value.schedule, /attempts\/5$/);
  },
);

test("Job inspector rejects a different attempt and bounds editable review text", async () => {
  const [row] = githubRows("org/repo", [run(2)]);
  const get = (jobs) =>
    inspectAttempt("org/repo", row, async (url, opts) => {
      assert.equal(
        url,
        "https://api.github.com/repos/org/repo/actions/runs/2/attempts/1/jobs?per_page=100",
      );
      assert.equal(opts.redirect, "error");
      assert.equal(opts.credentials, "omit");
      assert.deepEqual(opts.headers, { "User-Agent": "pixel-crew" });
      return Response.json({ total_count: 101, jobs });
    });
  await assert.rejects(get([check, check]));
  await assert.rejects(get([{ ...check, run_attempt: 2 }]));
  await assert.rejects(get([{ ...check, run_id: 3 }]));
  const result = await get(
    Array.from({ length: 100 }, (_, i) => ({ ...check, id: i + 1 })),
  );
  assert.equal(result.total, 101);
  assert.doesNotMatch(
    JSON.stringify(result),
    /private runner|other step|invalid.example/,
  );
  for (const en of [true, false]) {
    const text = reviewGoal(row, result, en);
    assert(text.length <= 4000);
    assert.match(text, /100\/101/);
    assert.match(text, en ? /omitted/ : /省略/);
  }
  const limited = await inspectAttempt(
    "org/repo",
    row,
    async () => new Response("private", { status: 429 }),
  );
  assert.deepEqual(limited, { error: "limit" });
});

test("GitHub waits for both applicable headers without leaking the response", async () => {
  const start = Date.parse("2026-01-01T00:00:00Z");
  let now = start,
    calls = 0;
  const read = githubFeed(
    "org/repo",
    async () => {
      calls++;
      if (calls === 1)
        return new Response("private", {
          status: 403,
          headers: {
            "Retry-After": "1800",
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(start / 1000 + 2000),
          },
        });
      return Response.json({ workflow_runs: [run(2)] });
    },
    () => now,
  );
  const retryAt = start + 2000000;
  await assert.rejects(read, {
    reason: "limit",
    retryAt,
    message: "GitHub unavailable",
  });
  now = retryAt - 1;
  await assert.rejects(read, { reason: "limit", retryAt });
  assert.deepEqual(await read.inspect({ runId: 2, attempt: 1 }), {
    error: "limit",
    retryAt,
  });
  assert.equal(calls, 1);
  now++;
  assert.equal((await read()).rows[0].runId, 2);
  assert.equal(calls, 2);
});
test("Attempt delays cover both endpoints and do not extend the list cache", async () => {
  for (const status of [429, 503]) {
    let now = Date.parse("2026-01-01T00:00:00Z"),
      calls = 0;
    const retryAt = now + 1800000;
    const read = githubFeed(
      "org/repo",
      async (url) => {
        calls++;
        if (url.includes("/jobs?"))
          return new Response("", {
            status,
            headers: {
              "Retry-After": new Date(retryAt).toUTCString(),
              "X-RateLimit-Remaining": "1",
              "X-RateLimit-Reset": String(retryAt / 1000 + 999),
            },
          });
        return Response.json({ workflow_runs: [run(calls)] });
      },
      () => now,
    );
    const a = await read();
    const expected = {
      error: status === 429 ? "limit" : "unavailable",
      retryAt,
    };
    assert.deepEqual(await read.inspect(a.rows[0]), expected);
    assert.equal(await read(), a);
    now = retryAt - 1;
    await assert.rejects(read, {
      reason: status === 429 ? "limit" : "network",
      retryAt,
    });
    assert.deepEqual(await read.inspect(a.rows[0]), expected);
    assert.equal(calls, 2);
    now++;
    assert.equal((await read()).rows[0].runId, 3);
  }
});
test("A permission failure and invalid quota hints cannot stall the feed forever", async () => {
  const read = githubFeed(
    "org/repo",
    async () =>
      new Response("", {
        status: 403,
        headers: {
          "Retry-After": "9".repeat(360),
          "X-RateLimit-Reset": "tomorrow",
        },
      }),
    () => 1000,
  );
  await assert.rejects(read, { reason: "access", retryAt: 181000 });
});

test("A successful last request preserves results and pauses both GitHub endpoints", async () => {
  let now = Date.parse("2026-01-01T12:00:00Z"),
    calls = 0;
  const row = { runId: 2, attempt: 1 };
  const read = githubFeed(
    "org/repo",
    async (url) => {
      calls++;
      return Response.json(
        url.includes("/jobs?")
          ? { total_count: 1, jobs: [check] }
          : { workflow_runs: [run(2)] },
        {
          headers: {
            "X-RateLimit-Remaining": calls === 3 ? "1" : "0",
            "X-RateLimit-Reset": String(now / 1000 + 300),
          },
        },
      );
    },
    () => now,
  );
  const first = await read();
  assert.equal(first.rows[0].runId, 2);
  assert.deepEqual(await read.inspect(row), {
    error: "limit",
    retryAt: now + 300000,
  });
  assert.equal(await read(), first);
  now += 299999;
  await assert.rejects(read, { reason: "limit", retryAt: now + 1 });
  assert.equal(calls, 1);
  now++;
  assert.equal((await read.inspect(row)).jobs.length, 1);
  await assert.rejects(read, { reason: "limit", retryAt: now + 300000 });
  assert.equal(calls, 2);
  now += 300000;
  assert.equal((await read()).rows.length, 1);
  assert.equal((await read.inspect(row)).jobs.length, 1);
  assert.equal(calls, 4);
});

test("The QA draft includes only verified timing from the selected attempt", async () => {
  const [row] = githubRows("org/repo", [run(2)]);
  const jobs = [
    {
      ...check,
      id: 22,
      status: "completed",
      name: "early",
      started_at: "2026-01-01T00:00:00Z",
      completed_at: "2026-01-01T00:00:01Z",
    },
    {
      ...check,
      status: "completed",
      started_at: "2026-01-01T00:00:03Z",
      completed_at: "2026-01-01T00:00:07Z",
    },
  ];
  const load = (list, total_count = list.length) =>
    inspectAttempt("org/repo", row, async () =>
      Response.json({ total_count, jobs: list }),
    );
  const result = await load(jobs);
  const text = reviewGoal(row, result, false);
  assert.match(text, /单项运行 5 秒 · 并行 0 秒 · 空档 2 秒/);
  assert.match(text, /空档前 · early .*job\/22/);
  assert.match(text, /空档后 · Windows <job> .*job\/11/);
  assert.doesNotMatch(text, /invalid.example|private runner/);
  assert.equal((await load(jobs, 101)).timing, undefined);
  assert.equal((await load([check])).timing, undefined);
  const pending = await load([jobs[0], { ...jobs[1], status: "in_progress" }]);
  assert.equal(pending.timing.timed, 1);
  assert.equal(pending.timing.longestGap, undefined);
  assert.doesNotMatch(reviewGoal(row, pending, true), /Longest gap/);
});

test("QA keeps the earlier job status but never sends its old interval as retry time", async () => {
  const [row] = githubRows("org/repo", [run(2, { run_attempt: 2 })]);
  const job = {
    ...check,
    run_attempt: 2,
    status: "completed",
    created_at: "2026-01-01T00:01:30Z",
    steps: [],
  };
  const jobs = [
    {
      ...job,
      name: "First",
      conclusion: "success",
      started_at: "2026-01-01T00:00:00Z",
      completed_at: "2026-01-01T00:00:10Z",
    },
    {
      ...job,
      id: 12,
      name: "Second",
      started_at: "2026-01-01T00:01:31Z",
      completed_at: "2026-01-01T00:01:34Z",
    },
  ];
  const result = await inspectAttempt("org/repo", row, async () =>
    Response.json({ jobs, total_count: 2 }),
  );
  assert.equal(result.timing.elapsed, 3000);
  assert.equal(result.timing.gap, 0);
  assert.equal(result.jobs.length, 2);
  assert.equal(result.jobs[1].earlier, true);
  const text = reviewGoal(row, result, true);
  assert.match(text, /First · success/);
  assert.match(text, /Earlier result · excluded from timing/);
  assert.doesNotMatch(text, /Longest gap/);
});

test("A public link pins the resolved attempt and shares limits with the inbox", async () => {
  const direct = "https://github.com/Org/Repo/actions/runs/2";
  const requests = [];
  let item = run(2, { run_attempt: 3, repository: { full_name: "org/repo" } });
  let mode = "ok",
    now = 1000;
  const feed = githubFeed(
    "another/project",
    async (url, init) => {
      requests.push(url);
      assert.equal(init.redirect, "error");
      assert.equal(init.credentials, "omit");
      assert.deepEqual(init.headers, { "User-Agent": "pixel-crew" });
      if (mode === "missing") return new Response("", { status: 404 });
      if (url.endsWith("/jobs?per_page=100"))
        return Response.json({
          total_count: 1,
          jobs: [{ ...check, run_attempt: mode === "mixed" ? 4 : 3 }],
        });
      return Response.json(
        item,
        mode === "last"
          ? {
              headers: {
                "x-ratelimit-remaining": "0",
                "x-ratelimit-reset": "99",
              },
            }
          : {},
      );
    },
    () => now,
  );
  for (const input of [
    null,
    {},
    "org/repo",
    direct + "/job/0",
    direct + "/attempts/0",
  ])
    assert.equal((await feed.lookup(input)).error, "invalid");
  assert.equal(requests.length, 0);
  const result = await feed.lookup(direct + "?discard#discard");
  const base = "https://api.github.com/repos/org/repo/actions/runs/2";
  assert.deepEqual(requests, [base, base + "/attempts/3/jobs?per_page=100"]);
  assert.equal(result.row.url, direct + "/attempts/3");
  assert.equal(result.jobs[0].status, "failure");
  assert.doesNotMatch(
    JSON.stringify(result),
    /someone|private runner|discard|private title/,
  );
  await assert.rejects(feed.lookup(direct + "/attempts/1"), /identity/);
  item.repository.full_name = "org/other";
  await assert.rejects(feed.lookup(direct), /identity/);
  item.repository.full_name = "org/repo";
  item.id = 4;
  await assert.rejects(feed.lookup(direct), /identity/);
  item.id = 2;
  mode = "missing";
  assert.equal((await feed.lookup(direct)).error, "missing");
  mode = "last";
  assert.equal((await feed.lookup(direct)).error, "limit");
  assert.equal(requests.length, 7);
  await assert.rejects(feed(), { reason: "limit" });
  assert.equal((await feed.lookup(direct)).retryAt, 99000);
  assert.equal(requests.length, 7);
  now = 99001;
  mode = "ok";
  assert.equal((await feed.lookup(direct)).row.attempt, 3);
  mode = "mixed";
  assert.deepEqual(await feed.lookup(direct), {
    error: "unavailable",
    row: result.row,
  });
});

test(
  "An ordinary office can draft an older attempt without polling, tools or dispatch",
  { timeout: 45000 },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "crew attempt "));
    const file = join(home, "requests");
    const pre = join(home, "fixture.mjs");
    const link = "https://github.com/Org/Repo/actions/runs/2/attempts/1";
    const api =
      "https://api.github.com/repos/" +
      link.slice("https://github.com/".length).toLowerCase();
    const jobLink = "https://github.com/Org/Repo/actions/runs/2/job/11";
    const jobAPI = "https://api.github.com/repos/org/repo/actions/jobs/11";
    const item = run(2, { repository: { full_name: "org/repo" } });
    writeFileSync(
      pre,
      [
        'import {appendFileSync} from "node:fs";',
        "globalThis.fetch=async url=>{appendFileSync(" +
          JSON.stringify(file) +
          ',url+"\\n");',
        "if(url===" +
          JSON.stringify(jobAPI) +
          ")return Response.json(" +
          JSON.stringify({ ...check, html_url: jobLink }) +
          ");",
        "if(url===" +
          JSON.stringify(api) +
          ")return Response.json(" +
          JSON.stringify(item) +
          ");",
        "if(url===" +
          JSON.stringify(api + "/jobs?per_page=100") +
          ")return Response.json(" +
          JSON.stringify({ jobs: [check], total_count: 1 }) +
          ");",
        'throw Error("unexpected request")};',
      ].join("\n"),
    );
    const port = 36000 + (process.pid % 1600);
    const root = "http://127.0.0.1:" + port;
    const child = spawn(
      process.execPath,
      [
        "--import",
        pathToFileURL(pre).href,
        "cli.mjs",
        "--port",
        String(port),
        "--review",
        link + "?discard=yes#private",
      ],
      {
        env: { PATH: process.env.PATH, HOME: home, USERPROFILE: home },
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
    const target = await new Promise((resolve, reject) => {
      let text = "";
      child.stdout.on("data", (chunk) => {
        text += chunk;
        const printed = text.match(/http:\/\/127\.0\.0\.1:\d+#review=\S+\r?\n/);
        if (printed) resolve(printed[0].trim());
      });
      child.once("exit", () => reject(Error("No review address")));
    });
    assert.equal(target, root + "#review=Org/Repo/actions/runs/2/attempts/1");
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const p = await browser.newPage({
      locale: "en-US",
      viewport: { width: 320, height: 660 },
    });
    p.setDefaultTimeout(8000);
    await p.goto(target);
    await p.waitForSelector("#runLink");
    assert.equal(await p.inputValue("#runLink"), link);
    assert(!existsSync(file));
    await p.fill("#runLink", "Org/Repo");
    await p.click("#inspectAttempt");
    assert.match(await p.innerText("#ciAttempt [role=status]"), /Paste/);
    assert(!existsSync(file));
    await p.fill("#runLink", link + "?discard#private");
    await p.click("#inspectAttempt");
    await p.waitForSelector(".runDraft");
    assert.equal(await p.getAttribute(".runOrigin", "href"), link);
    assert.match(await p.innerText(".ciJobs"), /Step 7 · npm test/);
    assert(
      await p
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    );
    await p.click("#changeRun");
    assert.equal(await p.inputValue("#runLink"), link);
    assert.equal(await p.locator(".runDraft").count(), 0);
    await p.keyboard.press("Escape");
    await p.click("#new");
    await p.click("[data-a=openRun]");
    await p.click("#fillRun");
    assert.match(await p.inputValue("#runLink"), /\/attempts\/2$/);
    await p.fill("#runLink", jobLink + "#step:1:7");
    await p.click("#inspectAttempt");
    await p.waitForSelector(".runDraft");
    assert.equal(await p.getAttribute(".runOrigin", "href"), link);
    assert.match(await p.innerText(".ciBrief"), /Linked job/);
    await p.click(".runDraft");
    const draft = await p.inputValue("#dispatch textarea");
    assert(draft.includes(link));
    assert(draft.includes(jobLink));
    assert.match(draft, /Step 7 · npm test/);
    assert.doesNotMatch(draft, /private|invalid.example|discard/);
    assert.equal(await p.inputValue("#picks select"), "staff-4");
    assert.equal(await p.inputValue("#strategy"), "solo");
    assert.equal(await p.isChecked("#useTools"), false);
    assert.equal((await (await fetch(root + "/api")).json()).jobs.length, 0);
    assert.deepEqual(readFileSync(file, "utf8").trim().split("\n"), [
      api,
      api + "/jobs?per_page=100",
      jobAPI,
      api,
      api + "/jobs?per_page=100",
    ]);
  },
);

test("A copied job pins its original attempt and the linked job leads the QA draft", async () => {
  const root = "https://github.com/Org/Repo/actions/runs/2";
  const job = root + "/job/11";
  const api = "https://api.github.com/repos/org/repo/actions/";
  const requests = [];
  let jobs = [{ ...check, id: 10, name: "Linux" }, check];
  const feed = githubFeed(undefined, async (url, init) => {
    requests.push(url);
    assert.equal(init.credentials, "omit");
    if (url === api + "jobs/11")
      return Response.json({ ...check, html_url: job.toLowerCase() });
    if (url === api + "runs/2/attempts/1")
      return Response.json(run(2, { repository: { full_name: "org/repo" } }));
    assert.equal(url, api + "runs/2/attempts/1/jobs?per_page=100");
    return Response.json({ total_count: 104, jobs });
  });
  const result = await feed.lookup(job + "?check_suite_focus=true#step:1:2");
  assert.deepEqual(
    requests,
    ["jobs/11", "runs/2/attempts/1", "runs/2/attempts/1/jobs?per_page=100"].map(
      (path) => api + path,
    ),
  );
  assert.equal(result.row.url, root + "/attempts/1");
  assert.equal(result.linkedJob, job);
  assert.equal(result.jobs[0].url, job);
  assert.equal(result.jobs[1].name, "Linux");
  const draft = reviewGoal(result.row, result, true);
  assert(draft.includes("Focus on the linked job · " + job));
  assert(
    !/step:1:2|check_suite_focus|invalid.example|private runner/.test(draft),
  );
  jobs = [jobs[0]];
  const partial = await feed.lookup(job);
  assert.equal(partial.error, "partial");
  assert(!partial.jobs);
});

test("A job outside the run or repository and an exhausted quota cannot select the latest attempt", async () => {
  const url = "https://github.com/Org/Repo/actions/runs/2/job/11";
  let requests = 0;
  for (const override of [
    { id: 12 },
    { run_id: 3 },
    { run_attempt: 0 },
    { run_attempt: "1" },
    { html_url: url.replace("Repo", "Other") },
    { html_url: url.replace("job/11", "job/12") },
    { html_url: null },
  ]) {
    const feed = githubFeed(undefined, async (endpoint) => {
      requests++;
      assert(endpoint.endsWith("/actions/jobs/11"));
      return Response.json({ ...check, html_url: url, ...override });
    });
    await assert.rejects(feed.lookup(url), /Job identity/);
  }
  assert.equal(requests, 7);
  const limited = githubFeed(
    "org/repo",
    async () => {
      requests++;
      return Response.json(
        { ...check, html_url: url },
        {
          headers: { "x-ratelimit-remaining": "0", "x-ratelimit-reset": "99" },
        },
      );
    },
    () => 1000,
  );
  assert.deepEqual(await limited.lookup(url), {
    error: "limit",
    retryAt: 99000,
  });
  await assert.rejects(limited(), { reason: "limit" });
  assert.equal(requests, 8);
});
