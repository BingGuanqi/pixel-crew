import { jobSpans } from "../public/job-spans.js";
import { runTarget, validJobs, matchesRun } from "../public/run.js";
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const { version } = JSON.parse(readFileSync("package.json", "utf8"));
const release = `https://github.com/BingGuanqi/pixel-crew/releases/download/v${version}`;

test("the office guides link to the board that launches this office version", () => {
  for (const file of ["README.md", "README.zh-CN.md", "docs/actions.md"]) {
    const links = [
      ...readFileSync(file, "utf8").matchAll(
        /\]\(([^)]+\/pixel-crew-actions\.html)\)/g,
      ),
    ];
    assert.ok(links.length, file);
    for (const [, url] of links) {
      assert.equal(url, `${release}/pixel-crew-actions.html`, file);
    }
  }
});

test("Actions board queries only on demand and keeps run and attempt identities", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "actions-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: "en-US",
    timezoneId: "UTC",
    viewport: { width: 320, height: 700 },
  });
  page.setDefaultTimeout(5000);
  const requests = [],
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const runs = ["failure", "success", "cancelled", null].map(
    (conclusion, i) => ({
      id: 100 + i,
      run_attempt: 3,
      status: conclusion ? "completed" : "queued",
      conclusion,
      head_branch: i ? "main" : "fix",
      display_title: "A".repeat(200),
      name: "Unit tests",
      run_number: i + 1,
      updated_at: "2026-01-01T12:00:00Z",
    }),
  );
  let mode = 200;
  let cancelledOnly = false;
  await page.route("https://**/*", (route) => {
    requests.push(route.request().url());
    if (mode === 503) return route.abort();
    if (mode !== 200)
      return route.fulfill({
        status: mode,
        headers:
          mode === 429
            ? {
                "retry-after": "60",
                "Access-Control-Expose-Headers": "Retry-After",
              }
            : {
                "Access-Control-Expose-Headers":
                  "X-RateLimit-Remaining, X-RateLimit-Reset",
                "x-ratelimit-remaining": "0",
                "x-ratelimit-reset": "1767268920",
              },
        body: "",
      });
    return route.fulfill({
      json: route.request().url().includes("/jobs?")
        ? {
            jobs: cancelledOnly
              ? [
                  {
                    id: 13,
                    run_id: 100,
                    run_attempt: 3,
                    name: "Windows",
                    status: "completed",
                    conclusion: "success",
                  },
                  {
                    id: 14,
                    run_id: 100,
                    run_attempt: 3,
                    name: "Linux",
                    status: "completed",
                    conclusion: "success",
                  },
                  {
                    id: 15,
                    run_id: 100,
                    run_attempt: 3,
                    name: "macOS",
                    status: "completed",
                    conclusion: "cancelled",
                    steps: [],
                  },
                ]
              : [
                  {
                    id: 5,
                    run_id: 100,
                    run_attempt: 3,
                    status: "completed",
                    conclusion: "failure",
                    name: "test (windows)",
                    steps: [
                      {
                        number: 2,
                        status: "completed",
                        conclusion: "failure",
                        name: "npm test",
                      },
                    ],
                  },
                ],
          }
        : { workflow_runs: runs },
    });
  });
  await page.clock.install({ time: new Date("2026-01-01T11:59:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T12:00:00Z"));
  await page.goto(pathToFileURL(file).href);
  await page.fill("#repo", "https://example.com/foo/bar");
  await page.click("#go");
  assert.deepEqual(requests, []);
  await page.fill("#repo", "https://github.com/Org/App/");
  await page.click("#go");
  await page.waitForSelector(".run");
  assert.deepEqual(await page.locator(".count").allTextContents(), [
    "1",
    "1",
    "1",
  ]);
  assert.equal(await page.locator("a.run").count(), 4);
  assert.match(await page.innerText("#others"), /1$/);
  await page.click("#others");
  assert.equal(await page.locator("a.run").count(), 1);
  assert.match(
    await page.getAttribute("a.run", "href"),
    /runs\/102\/attempts\/3$/,
  );
  await page.selectOption("#branch", "fix");
  assert.equal(await page.locator("a.run").count(), 0);
  assert.match(await page.innerText("#others"), /0$/);
  await page.click("#all");
  assert(await page.isHidden("#others"));
  await page.selectOption("#branch", "");
  assert.equal(await page.locator("a.run").count(), 4);
  await page.click("#officeTitle");
  assert.equal(
    await page.inputValue("#command"),
    `npx ${release}/pixel-crew.tgz --github Org/App`,
  );
  await page.fill("#repo", "Other/Unsubmitted");
  assert.ok((await page.inputValue("#command")).endsWith("--github Org/App"));
  await page.selectOption("#branch", "main");
  assert.equal(await page.locator("a.run").count(), 3);
  await page.click(".room:nth-child(2)");
  assert.equal(await page.locator("a.run").count(), 0);
  await page.selectOption("#branch", "fix");
  await page.click("#lang");
  assert.equal(requests.length, 1);
  await page.click(".inspect");
  await page.getByText("2. npm test").waitFor();
  assert.equal(
    await page.locator(".details a").getAttribute("href"),
    "https://github.com/Org/App/actions/runs/100/job/5",
  );
  assert.deepEqual(requests, [
    "https://api.github.com/repos/Org/App/actions/runs?per_page=50",
    "https://api.github.com/repos/Org/App/actions/runs/100/attempts/3/jobs?per_page=100",
  ]);
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  // A filter must not skew the all-branch summary. Identifying text must
  // have no effect on PNG bytes when the repository name is hidden.
  await page.click("#preview");
  const card = page.locator("#card");
  assert.match(
    await card.getAttribute("aria-label"),
    /Org\/App.*进行中 1.*需关注 1.*通过 1.*其他 1/,
  );
  await page.check("#hideName");
  assert.doesNotMatch(await card.getAttribute("aria-label"), /Org|App/);
  const png = await card.evaluate((c) => c.toDataURL());
  const download = page.waitForEvent("download");
  await page.click("#save");
  const bytes = readFileSync(await (await download).path());
  assert.equal(bytes.readUInt32BE(16), 1200);
  assert.equal(bytes.readUInt32BE(20), 630);
  assert.equal(bytes.toString("base64"), png.split(",")[1]);
  await page.click("#dismiss");
  assert.equal(requests.length, 2);
  runs.forEach((run) => {
    run.display_title = "Another title";
    run.head_branch = "changed";
    run.name = "another job";
  });
  await page.fill("#repo", "Example/Other");
  await page.click("#go");
  await page.getByText(/Example\/Other/).waitFor();
  await page.click("#preview");
  assert.ok(await card.evaluate((c, prior) => c.toDataURL() === prior, png));
  await page.click("#dismiss");
  assert.equal(requests.length, 3);
  cancelledOnly = true;
  await page.click(".room:nth-child(2)");
  await page.click(".inspect");
  await page.getByText("已取消 · 无步骤记录").waitFor();
  const box = page.locator(".details");
  assert.match(await box.innerText(), /通过 2 · 需关注 0 · 取消 1/);
  assert.match(await box.innerText(), /未见失败项/);
  assert.equal(
    await box.locator("a").first().getAttribute("href"),
    "https://github.com/Example/Other/actions/runs/100/job/15",
  );
  await box.getByText("更多任务明细", { exact: true }).click();
  assert.match(await box.innerText(), /Windows/);
  // Switch from the expanded jobs by keyboard with the page clock paused.
  await page.locator("#lang").press("Enter");
  await page.getByText("cancelled · No steps reported").waitFor();
  assert.equal(requests.length, 4);
  await page.click("#lang");
  await page.click(".inspect");
  await page.click(".inspect");
  await page.getByText("已取消 · 无步骤记录").waitFor();
  assert.equal(requests.length, 4);
  await page.selectOption("#branch", "changed");
  await page.clock.fastForward(30000);
  await page.fill("#repo", "https://github.com/example/other/");
  mode = 429;
  await page.click("#go");
  await page.getByText(/上限/).waitFor();
  await page.getByText(/上次结果 · Example/).waitFor();
  assert.match(await page.innerText("#state"), /建议重试时间.*:01:30/);
  assert.match(await page.innerText("#state"), /查询于.*:00:00/);
  assert.equal(await page.locator("a.run").count(), 1);
  assert.equal(await page.inputValue("#branch"), "changed");
  assert.match(await box.innerText(), /取消 1/);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.click("#lang");
  assert.ok(await page.isDisabled("#go"));
  assert.ok(await page.isDisabled("#sample"));
  await page.locator("form").evaluate((f) => f.requestSubmit());
  await page.click(".inspect");
  await page.click(".inspect");
  assert.match(await box.innerText(), /cancelled · No steps reported/);
  await page.click("#lang");
  await page.click("#preview");
  assert.equal(await page.innerText("#heading"), "上次结果");
  assert.match(await card.getAttribute("aria-label"), /上次结果/);
  assert.ok(await card.evaluate((c, prior) => c.toDataURL() !== prior, png));
  const stale = page.waitForEvent("download");
  await page.click("#save");
  assert.match(
    (await stale).suggestedFilename(),
    /^pixel-crew-actions-previous-2026-01-01\.png$/,
  );
  await page.click("#dismiss");
  await page.click("#lang");
  await page.clock.fastForward(59999);
  assert.ok(await page.isDisabled("#go"));
  await page.clock.fastForward(1);
  assert.ok(await page.isEnabled("#go"));
  assert.equal(requests.length, 5);
  mode = 503;
  await page.click("#go");
  await page.getByText(/Check your network/).waitFor();
  assert.match(await page.innerText("#state"), /Previous results/);
  assert.doesNotMatch(await page.innerText("#state"), /Retry after/);
  mode = 200;
  await page.click("#go");
  await page.getByText(/example\/other · Checked/).waitFor();
  assert.equal(await page.locator(".details a").count(), 0);
  assert.equal(await page.inputValue("#branch"), "changed");
  assert.equal(await page.locator("#branch option").count(), 2);
  mode = 404;
  await page.click("#go");
  await page.getByText(/Repository unavailable/).waitFor();
  assert.equal(await page.locator(".run").count(), 0);
  assert.equal(await page.inputValue("#command"), "");
  mode = 200;
  await page.click("#go");
  await page.waitForSelector("a.run");
  mode = 403;
  await page.fill("#repo", "New/Project");
  await page.click("#go");
  await page.getByText(/API limit/).waitFor();
  assert.match(await page.innerText("#state"), /Retry after.*:02:00/);
  assert.equal(
    await page.getAttribute("#state a", "href"),
    "https://github.com/New/Project/actions",
  );
  assert.equal(await page.locator(".run").count(), 0);
  assert.equal(await page.inputValue("#command"), "");
  await page.clock.fastForward(30000);
  mode = 200;
  await page.click("#go");
  await page.waitForSelector("a.run");
  mode = 429;
  await page.locator(".inspect").first().click();
  await page.getByText(/limited the job check/).waitFor();
  const total = requests.length;
  assert.ok(await page.isDisabled("#go"));
  assert.ok(await page.locator(".inspect").last().isDisabled());
  assert.doesNotMatch(await page.innerText("#state"), /Previous results/);
  await page.clock.fastForward(60000);
  assert.equal(requests.length, total);
  mode = 200;
  await page.locator(".inspect").first().click();
  await page.getByText("cancelled · No steps reported").waitFor();
  assert.equal(requests.length, total + 1);
  assert.equal(await page.locator("#state .wait").count(), 0);
  assert.deepEqual(errors, []);
});

const runURL = "https://github.com/Org/Repo/actions/runs/100";
const sampleRun = {
  id: 100,
  repository: { full_name: "org/repo" },
  run_attempt: 2,
  name: "private-workflow",
  head_branch: "private-branch",
  status: "completed",
  conclusion: "success",
  run_number: 23,
  updated_at: "2026-01-01T01:23:45Z",
};
function timed(id, start, end, extra = {}) {
  const at = (sec) => new Date(Date.UTC(2026, 0, 1, 1, 23, sec)).toISOString();
  return {
    id,
    run_id: 100,
    run_attempt: 2,
    status: "completed",
    conclusion: "success",
    name: "private | <tag>" + id,
    started_at: at(start),
    completed_at: at(end),
    ...extra,
  };
}

test("Run URLs preserve exact identities and never send a pasted query or fragment", () => {
  const t = runTarget(runURL + "/attempts/2/?check_suite_focus=true#job");
  assert.deepEqual(t, {
    repo: "Org/Repo",
    run: 100,
    attempt: 2,
    path: "Org/Repo/actions/runs/100/attempts/2",
  });
  for (const url of [
    "Org/Repo/actions/runs/100",
    runURL + "/job/0",
    runURL + "/attempts/0",
    runURL + "/attempts/9007199254740992",
    runURL + "suffix",
    runURL.replace("github.com", "github.com.example"),
    runURL.replace("Org/Repo", "Org/.."),
  ])
    assert.equal(runTarget(url), null, url);
  assert.ok(matchesRun(t, sampleRun));
  for (const change of [
    { repository: { full_name: "org/other" } },
    { id: 101 },
    { run_attempt: 1 },
  ])
    assert.ok(!matchesRun(t, { ...sampleRun, ...change }));
  const j = timed(3, 1, 10);
  for (const jobs of [
    [j, j],
    [{ ...j, run_attempt: 1 }],
    [{ ...j, run_id: 101 }],
    [null],
  ])
    assert.ok(!validJobs(sampleRun, { jobs }));
  assert.ok(!validJobs(sampleRun, { jobs: [j], total_count: 0 }));
});

test("Job timeline counts triple overlap once, leaves gaps and omits incomplete or skipped spans", () => {
  const a = timed(1, 0, 20),
    b = timed(2, 10, 22),
    c = timed(3, 15, 25);
  const omitted = [
    timed(4, 0, 50, { conclusion: "skipped" }),
    timed(5, 1, 50, { status: "in_progress" }),
    timed(6, 9, 1),
    timed(7, 0, 50, { completed_at: null }),
  ];
  const result = jobSpans([
    c,
    b,
    a,
    ...omitted,
    timed(8, 27, 29),
    timed(9, 29, 30),
  ]);
  assert.equal(result.elapsed, 30000);
  assert.equal(result.overlap, 12000);
  assert.equal(result.longest, 20000);
  assert.deepEqual(
    result.lanes.map((l) => l.job.id),
    [1, 2, 3, 8, 9],
  );
  assert.equal(jobSpans(omitted), null);
  assert.equal(jobSpans([timed(1, 0, 0)]).elapsed, 0);
});

test("Single-run board inspects older attempts, isolates retries and exports only relative times", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "attempt-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 700 },
  });
  p.setDefaultTimeout(6000);
  const errors = [],
    urls = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const jobs = [
    timed(2, 1, 17),
    timed(1, 0, 15),
    timed(3, 2, 12, { name: "x".repeat(300) }),
    timed(4, 0, 20, { status: "in_progress" }),
  ];
  let mode = "ok";
  await p.route("https://**/*", (r) => {
    const url = r.request().url();
    urls.push(url);
    if (mode === "offline") return r.abort();
    if (mode === "404") return r.fulfill({ status: 404, body: "" });
    if (url.includes("/jobs?")) {
      if (mode === "badJob")
        return r.fulfill({
          json: { jobs: [timed(1, 1, 2, { run_attempt: 1 })] },
        });
      if (mode === "limited") return r.fulfill({ status: 429, body: "" });
      return r.fulfill({ json: { jobs, total_count: 102 } });
    }
    if (url.endsWith("/runs?per_page=50"))
      return r.fulfill({ json: { workflow_runs: [sampleRun] } });
    return r.fulfill({ json: sampleRun });
  });
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value) => (window.copied = value) },
    }),
  );
  await p.goto(pathToFileURL(file).href);
  const query = async (value) => {
    await p.fill("#repo", value);
    await p.click("#go");
    await p.waitForSelector("#go:enabled");
  };
  const pinned = runURL + "/attempts/2";
  await query(pinned + "?ignored=true#private");
  const api = "https://api.github.com/repos/Org/Repo/actions/runs/100";
  assert.deepEqual(urls, [
    api + "/attempts/2",
    api + "/attempts/2/jobs?per_page=100",
  ]);
  assert.equal(await p.getAttribute("a.run", "href"), pinned);
  await p.click("#officeTitle");
  const reviewCommand = await p.inputValue("#command");
  assert.equal(
    reviewCommand,
    `npx ${release}/pixel-crew.tgz --review ${pinned} --open`,
  );
  assert.doesNotMatch(reviewCommand, /ignored|private/);
  assert.equal(await p.innerText("#attemptURL"), pinned);
  await p.click("#copyCommand");
  assert.equal(await p.evaluate(() => window.copied), reviewCommand);
  await p.click("#officeTitle");
  assert.ok(await p.isHidden("#preview"));
  assert.deepEqual(await p.locator(".metrics b").allTextContents(), [
    "17 s",
    "14 s",
    "16 s",
  ]);
  assert.match(await p.innerText(".lanes"), /3 \/ 102 timed/);
  assert.equal(await p.locator(".pairToggle").count(), 0);
  assert.equal(await p.locator(".coverage").count(), 0);
  assert.match(await p.innerText(".partial"), /excluded/);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.click(".exportTimeline summary");
  const md = await p.inputValue(".exportTimeline textarea");
  assert.doesNotMatch(md, /private|Org|Repo|http|2026|<tag>|xxxx|01:23/);
  assert.match(md, /\| 2 \| 1 \| 17 \| 16 \|/);
  assert.match(md, /Partial view/);
  await p.click(".exportTimeline button");
  assert.equal(await p.evaluate(() => window.copied), md);
  await p.click("#lang");
  assert.match(await p.inputValue(".exportTimeline textarea"), /重叠 14 秒/);
  await p.click(".inspect");
  await p.click(".inspect");
  assert.equal(urls.length, 2);
  mode = "offline";
  await query(pinned);
  assert.match(await p.innerText("#state"), /上次结果/);
  assert.equal(await p.locator(".lane").count(), 3);
  assert.equal(await p.locator(".exportTimeline").count(), 0);
  await query(runURL + "/attempts/1");
  assert.equal(await p.locator(".lane").count(), 0);
  mode = "ok";
  await query(runURL + "/attempts/1");
  assert.equal(urls.at(-1), api + "/attempts/1");
  assert.match(await p.innerText("#state"), /不一致/);
  assert.equal(await p.inputValue("#command"), "");
  mode = "404";
  await query(pinned);
  assert.equal(await p.getAttribute("#state a", "href"), pinned);
  mode = "badJob";
  await query(runURL);
  assert.equal(await p.inputValue("#command"), reviewCommand);
  assert.equal(urls.at(-2), api);
  assert.equal(urls.at(-1), api + "/attempts/2/jobs?per_page=100");
  assert.match(await p.innerText(".details"), /无法核对/);
  assert.equal(await p.locator(".lane").count(), 0);
  mode = "ok";
  await p.click(".inspect");
  await p.waitForSelector(".lane");
  await p.click("#all");
  await p.waitForSelector("#preview");
  assert.equal(await p.inputValue("#repo"), "Org/Repo");
  assert.equal(await p.locator(".lane").count(), 0);
  await p.click(".inspect");
  await p.waitForSelector(".lane");
  mode = "limited";
  await p.fill("#repo", pinned);
  await p.click("#go");
  await p.waitForSelector("#state .wait");
  assert.ok(await p.isDisabled("#example"));
  assert.ok(await p.isDisabled("#all"));
  assert.ok(await p.isDisabled("#go"));
  assert.ok(await p.isDisabled(".inspect"));
  assert.equal(await p.locator(".lane").count(), 0);
  assert.deepEqual(errors, []);
});

test("The last available request keeps its result and delays follow-up requests", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "actions-credit-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    locale: "en-US",
    timezoneId: "UTC",
    viewport: { width: 320, height: 740 },
  });
  p.setDefaultTimeout(4000);
  const now = Date.parse("2026-01-01T12:00:00Z");
  await p.clock.install({ time: new Date(now - 1000) });
  await p.clock.pauseAt(new Date(now));
  const requests = [];
  await p.route("https://**/*", (route) => {
    const url = route.request().url();
    requests.push(url);
    const remaining = requests.length > 2 ? "1" : "0";
    return route.fulfill({
      headers: {
        "Access-Control-Expose-Headers":
          "X-RateLimit-Remaining, X-RateLimit-Reset",
        "X-RateLimit-Remaining": remaining,
        "X-RateLimit-Reset": String(now / 1000 + requests.length * 60),
      },
      json: url.includes("/jobs?")
        ? { total_count: 1, jobs: [timed(1, 1, 2)] }
        : sampleRun,
    });
  });
  await p.goto(pathToFileURL(file).href);
  await p.fill("#repo", runURL);
  await p.click("#go");
  await p.locator("a.run").waitFor();
  await p.waitForFunction(
    () => !document.getElementById("state").innerText.includes("Reading jobs"),
    null,
    { polling: 50 },
  );
  assert.equal(requests.length, 1);
  assert.match(await p.innerText("#state"), /Retry after.*:01:00/);
  assert.doesNotMatch(await p.innerText("#state"), /Previous results|denied/);
  assert.ok(await p.isDisabled(".inspect"));
  await p.clock.fastForward(59999);
  assert.ok(await p.isDisabled("#go"));
  await p.clock.fastForward(1);
  assert.equal(requests.length, 1);
  await p.click(".inspect");
  await p.locator(".metrics").waitFor();
  assert.equal(requests.length, 2);
  assert.ok(await p.isDisabled("#go"));
  await p.click(".inspect");
  await p.click(".inspect");
  assert.equal(requests.length, 2);
  assert.ok(await p.isVisible(".metrics"));
  await p.clock.fastForward(60000);
  assert.ok(await p.isEnabled("#go"));
  assert.equal(requests.length, 2);
  await p.click("#go");
  await p.waitForSelector("#go:enabled");
  assert.equal(requests.length, 4);
});

test("Job windows partition exactly and point events do not split a gap", () => {
  const spans = jobSpans([
    timed(5, 13, 17),
    timed(3, 7, 7),
    timed(1, 0, 5),
    timed(2, 1, 3),
    timed(4, 10, 12),
  ]);
  assert.deepEqual([spans.solo, spans.overlap, spans.gap], [9000, 2000, 6000]);
  assert.deepEqual(spans.gaps, [
    { from: 5000, to: 10000, length: 5000, before: 0, after: 3 },
    { from: 12000, to: 13000, length: 1000, before: 3, after: 4 },
  ]);
  const tied = jobSpans([timed(11, 0, 1), timed(12, 3, 6), timed(13, 8, 10)]);
  assert.deepEqual(
    tied.gaps.map((g) => g.from),
    [1000, 6000],
  );
  const noGap = jobSpans([timed(1, 0, 8), timed(2, 8, 11)]);
  assert.equal(noGap.phases.length, 1);
  assert.equal(noGap.solo, noGap.elapsed);
  const point = jobSpans([timed(1, 0, 0), timed(2, 3, 3)]);
  assert.deepEqual([point.solo, point.overlap, point.gap], [0, 0, 3000]);
});

test("Inspect gaps without another request and export relative boundaries only", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "gaps-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 800 },
  });
  p.setDefaultTimeout(6000);
  const jobs = [
    timed(10, -30, -20, {
      created_at: new Date(Date.UTC(2026, 0, 1, 1, 23, 0)).toISOString(),
    }),
    timed(12, 4, 65),
    timed(11, 0, 89),
    timed(13, 300, 412, { name: "x".repeat(240) }),
    timed(14, 434, 440),
  ];
  const urls = [];
  await p.route("https://**/*", (r) => {
    urls.push(r.request().url());
    return r.fulfill({
      json: r.request().url().includes("/jobs?")
        ? { total_count: jobs.length, jobs }
        : sampleRun,
    });
  });
  await p.goto(pathToFileURL(file).href);
  await p.fill("#repo", runURL);
  await p.click("#go");
  await p.waitForSelector(".gapControls select");
  assert.deepEqual(await p.locator(".metrics b").allTextContents(), [
    "146 s",
    "61 s",
    "233 s",
  ]);
  const links = () =>
    p.locator(".gapBounds a").evaluateAll((a) => a.map((el) => el.href));
  assert.deepEqual(await links(), [runURL + "/job/11", runURL + "/job/13"]);
  assert.match(await p.innerText(".gapPanel"), /Longest gap · 211 s/);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await p.selectOption(".gapControls select", "1");
  assert.deepEqual(await links(), [runURL + "/job/13", runURL + "/job/14"]);
  assert.equal(await p.locator(".phase0.selected").count(), 1);
  assert.match(await p.innerText(".gapBounds"), /412 s/);
  const md = await p.inputValue(".exportTimeline textarea");
  assert.match(md, /Earlier results excluded from timing · 1/);
  assert.match(
    await p.innerText(".details"),
    /Earlier results excluded from timing · 1/,
  );
  assert.equal(await p.locator(".lane").count(), 4);
  assert.match(md, /Longest gap · 211 s \(89 → 300 s\) · Job 1 → Job 3/);
  assert.doesNotMatch(md, /private|xxx|2026|https|Org/);
  await p.click("#lang");
  assert.match(
    await p.inputValue(".exportTimeline textarea"),
    /计时空档 233 秒/,
  );
  assert.equal(urls.length, 2);
});

test("Compare verified adjacent attempts on demand without changing the current report or handoff", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "retry-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 720 },
  });
  p.setDefaultTimeout(6000);
  const errors = [],
    urls = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const current = [
    timed(1, 0, 20, { name: "worker A" }),
    timed(2, 1, 15, { name: "worker B", created_at: "2026-01-01T01:24:00Z" }),
    timed(3, 2, 12, { name: "repeat" }),
    timed(4, 0, 25, { name: "repeat" }),
    timed(5, 2, 10, { name: "x".repeat(300) }),
  ];
  const previous = [
    timed(11, 1, 5, { name: "worker B", run_attempt: 1 }),
    timed(12, 1, 902, {
      name: "worker A",
      run_attempt: 1,
      conclusion: "cancelled",
      steps: [],
    }),
    timed(13, 1, 4, { name: "repeat", run_attempt: 1 }),
    timed(14, 0, 2, {
      name: "x".repeat(300),
      run_attempt: 1,
      conclusion: "failure",
    }),
  ];
  let mode = "ok";
  await p.route("https://**/*", (r) => {
    const url = r.request().url();
    urls.push(url);
    if (!url.includes("/jobs?")) return r.fulfill({ json: sampleRun });
    if (url.includes("/attempts/2/"))
      return r.fulfill({
        json: { jobs: current, total_count: current.length },
      });
    if (mode === "offline") return r.abort();
    if (mode === "limit") return r.fulfill({ status: 429, body: "" });
    const jobs = mode === "mismatch" ? current : previous;
    return r.fulfill({
      json: { jobs, total_count: mode === "partial" ? 101 : jobs.length },
    });
  });
  await p.goto(pathToFileURL(file).href);
  const go = async () => {
    await p.fill("#repo", runURL + "/attempts/2");
    await p.click("#go");
    await p.waitForSelector(".pairToggle:enabled");
  };
  await go();
  const markdown = () => p.inputValue(".exportTimeline textarea");
  const command = () => p.inputValue("#command");
  const initial = [await markdown(), await command()];
  assert.equal(urls.length, 2);
  const toggle = p.locator(".pairToggle");
  await toggle.press("Enter");
  const report = p.locator(".attemptReport");
  await report.waitFor();
  assert.equal(await p.locator(".pairToggle:focus").count(), 1);
  assert.equal(
    urls[2],
    "https://api.github.com/repos/Org/Repo/actions/runs/100/attempts/1/jobs?per_page=100",
  );
  assert.match(await report.innerText(), /2 of 3 matched/);
  assert.match(await report.innerText(), /Unpaired by name .*1 \/ 2/);
  assert.doesNotMatch(await report.textContent(), /repeat|901 s/);
  assert.match(await report.innerText(), /No steps reported/);
  const a = report.locator(".pairRow").first();
  assert.deepEqual(
    await a.locator("a").evaluateAll((rows) => rows.map((row) => row.href)),
    [runURL + "/job/12", runURL + "/job/1"],
  );
  await p.click(".samePairs summary");
  assert.match(await report.innerText(), /Earlier result/);
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  assert.deepEqual([await markdown(), await command()], initial);
  await toggle.press("Enter");
  await toggle.press("Enter");
  await p.click("#lang");
  assert.match(await report.innerText(), /状态变化 2 项 · 配对 3 项/);
  assert.match(await report.innerText(), /无步骤记录/);
  assert.match(await report.innerText(), /早期结果 · 1/);
  await p.click("#lang");
  assert.equal(urls.length, 3);
  for (const [behavior, expected] of [
    ["partial", "Incomplete job lists"],
    ["mismatch", "did not match"],
    ["offline", "Previous jobs unavailable"],
    ["limit", "Previous jobs unavailable"],
  ]) {
    mode = behavior;
    await go();
    await toggle.click();
    await p.locator(".pairStatus").filter({ hasText: expected }).waitFor();
    assert.equal(await p.locator(".pairRow").count(), 0);
    assert.deepEqual([await markdown(), await command()], initial);
  }
  assert(await toggle.isDisabled());
  assert(await p.isDisabled("#go"));
  assert.deepEqual(errors, []);
});

test("Mark cancellations with no steps in the chart and anonymous copy without fetching another attempt", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "no-steps-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({ locale: "en-US" });
  p.setDefaultTimeout(5000);
  const urls = [];
  const jobs = [
    timed(61, 0, 901, { conclusion: "cancelled", run_attempt: 1, steps: [] }),
    timed(62, 906, 909, { run_attempt: 1 }),
  ];
  await p.route("https://**/*", (r) => {
    urls.push(r.request().url());
    return r.fulfill({
      json: r.request().url().includes("/jobs?")
        ? { jobs, total_count: 2 }
        : { ...sampleRun, run_attempt: 1, conclusion: "failure" },
    });
  });
  await p.goto(pathToFileURL(file).href);
  await p.fill("#repo", runURL + "/attempts/1");
  await p.click("#go");
  await p.waitForSelector(".lanes");
  assert.equal(await p.locator(".pairToggle").count(), 0);
  assert.match(
    await p.innerText(".lanes"),
    /Cancelled without step records · 1\./,
  );
  const md = await p.inputValue(".exportTimeline textarea");
  assert.match(md, /Cancelled without step records · 1\./);
  assert.match(md, /Window 909 s/);
  assert.doesNotMatch(md, /private|https|Repo/);
  await p.click("#lang");
  assert.match(
    await p.inputValue(".exportTimeline textarea"),
    /已取消且无步骤记录 · 1。/,
  );
  assert.equal(urls.length, 2);
});

test("An empty cancelled attempt needs matching runner evidence before attributing a failure", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "runner-check-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 760 },
  });
  p.setDefaultTimeout(5000);
  const api = "https://api.github.com/repos/Org/Repo/";
  const check = (id) => api + "check-runs/" + id;
  const cancelled = (id, extra = {}) =>
    timed(id, 0, 900, {
      name: id === 5 || id === 7 ? "mac" : "job-" + id,
      conclusion: "cancelled",
      steps: [],
      runner_id: 0,
      check_run_url: check(id),
      ...extra,
    });
  const jobs = [
    cancelled(7),
    cancelled(8, { runner_id: 25 }),
    cancelled(9, {
      steps: [{ name: "Build", number: 1, conclusion: "cancelled" }],
    }),
    cancelled(10, { check_run_url: check(111) }),
    cancelled(11, { steps: undefined }),
    cancelled(12, { created_at: "2026-01-02T00:00:00Z" }),
    cancelled(13, { check_run_url: "https://example.org/check-runs/13" }),
  ];
  const failure = {
    path: ".github",
    annotation_level: "failure",
    message:
      "The job was not acquired by Runner of type hosted even after multiple attempts",
    raw_details: "private-annotation",
  };
  const signals = [
    { ...failure, annotation_level: "notice" },
    { ...failure, path: "lib/example" },
    {
      ...failure,
      message:
        "Due to capacity constraints, jobs targeting macOS arm64 runners may experience longer queue times.",
    },
  ];
  const urls = [];
  const gate = Promise.withResolvers();
  let state = "pending";
  await p.route("https://**/*", async (r) => {
    const url = r.request().url();
    urls.push(url);
    if (url.includes("/annotations?")) {
      if (state === "pending") await gate.promise;
      if (state === "error") return r.fulfill({ status: 404 });
      if (state === "limited")
        return r.fulfill({
          status: 429,
          headers: {
            "Retry-After": "60",
            "Access-Control-Expose-Headers": "Retry-After",
          },
        });
      return r.fulfill({ json: state === "known" ? [failure] : signals });
    }
    if (url.includes("/jobs?")) {
      const items = url.includes("/attempts/1/")
        ? [cancelled(5, { run_attempt: 1 })]
        : jobs;
      return r.fulfill({ json: { jobs: items, total_count: items.length } });
    }
    return r.fulfill({ json: { ...sampleRun, conclusion: "failure" } });
  });
  await p.goto(pathToFileURL(file).href);
  await p.fill("#repo", runURL + "/attempts/2");
  await p.click("#go");
  const trigger = p.locator(".runnerCheck button").first();
  await trigger.waitFor();
  assert.equal(await p.locator(".runnerCheck").count(), 1);
  const md = await p.inputValue(".exportTimeline textarea");
  assert.equal(urls.length, 2);
  await trigger.press("Enter");
  await trigger.press("Enter");
  await p.waitForSelector('.runnerCheck [aria-disabled="true"]');
  gate.resolve();
  await p.getByText(/Reason unconfirmed/).waitFor();
  assert.equal(urls.length, 3);
  assert.equal(urls.at(-1), check(7) + "/annotations?per_page=100");
  assert(await trigger.evaluate((el) => el === document.activeElement));
  state = "error";
  await trigger.click();
  await p.getByText(/Annotations unavailable/).waitFor();
  state = "known";
  await p.click(".pairToggle");
  const prior = p.locator(".attemptReport .runnerCheck");
  await prior.locator("button").click();
  await prior.getByText(/No runner picked up/).waitFor();
  assert.match(await prior.innerText(), /900 s between timestamps · 0 steps/);
  assert.equal(urls.at(-1), check(5) + "/annotations?per_page=100");
  assert.match(
    await p.locator(".runnerCheck").first().innerText(),
    /Annotations unavailable/,
  );
  await p.click("#lang");
  assert.match(await prior.innerText(), /第 1 次 · 未分配到执行机/);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await p.click("#lang");
  assert.equal(urls.length, 6);
  await trigger.click();
  await p.getByText(/Attempt 2 · No runner picked up/).waitFor();
  assert.equal(await p.inputValue(".exportTimeline textarea"), md);
  assert.doesNotMatch(
    await p.innerText("body"),
    /private-annotation|The job was not acquired/,
  );
  state = "limited";
  await trigger.click();
  await p.waitForSelector(".runnerCheck button:disabled");
  assert.match(
    await p.locator(".runnerCheck").first().innerText(),
    /rate limit/,
  );
  assert(await p.isDisabled("#go"));
  assert.equal(await p.inputValue(".exportTimeline textarea"), md);
  assert.equal(urls.length, 8);
});

test("A copied job opens its original attempt and keeps the job in the office command", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "job-link-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const file = join(root, "actions.html");
  execFileSync(process.execPath, ["tools/actions/build.mjs", file]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 760 },
  });
  p.setDefaultTimeout(6000);
  const url = runURL + "/job/12";
  const job = timed(12, 0, 3, { html_url: url, name: "Linux", run_attempt: 1 });
  const urls = [];
  let mode = "ok";
  await p.route("https://**/*", async (r) => {
    const path = r.request().url().split("/actions/")[1];
    urls.push(path);
    if (path === "jobs/12")
      return r.fulfill({
        json: { ...job, run_id: mode === "wrong" ? 101 : 100 },
        headers:
          mode === "limit"
            ? {
                "x-ratelimit-remaining": "0",
                "Access-Control-Expose-Headers": "x-ratelimit-remaining",
              }
            : {},
      });
    if (path === "runs/100/attempts/1")
      return r.fulfill({ json: { ...sampleRun, run_attempt: 1 } });
    if (path === "runs/100/attempts/1/jobs?per_page=100")
      return r.fulfill({ json: { jobs: [job], total_count: 1 } });
    return r.abort();
  });
  await p.goto(pathToFileURL(file).href);
  await p.fill("#repo", url + "?discard=1#step:1:2");
  await p.click("#go");
  await p.waitForSelector(".linkedJob");
  assert.equal(await p.getAttribute(".linkedJob", "href"), url);
  assert.match(await p.innerText(".linkedJob"), /Linked job · Linux · success/);
  assert.equal(
    await p.inputValue("#command"),
    "npx " + release + "/pixel-crew.tgz --review " + url + " --open",
  );
  assert.deepEqual(urls, [
    "jobs/12",
    "runs/100/attempts/1",
    "runs/100/attempts/1/jobs?per_page=100",
  ]);
  await p.click("#lang");
  assert.match(await p.innerText(".linkedJob"), /链接指定的作业/);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  mode = "wrong";
  await p.click("#go");
  await p.getByText(/返回记录与指定运行不一致/).waitFor();
  assert.equal(await p.inputValue("#command"), "");
  mode = "limit";
  await p.click("#go");
  await p.waitForSelector(".wait");
  assert.deepEqual(urls.slice(3), ["jobs/12", "jobs/12"]);
  assert.equal(await p.inputValue("#command"), "");
});

test("Hosted board shares a verified attempt or job and waits for the recipient to check it", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "crew-link-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const site = join(root, "site");
  execFileSync(process.execPath, ["tools/build-pages.mjs", site]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 780 },
  });
  p.setDefaultTimeout(8000);
  const url = "https://bingguanqi.github.io/pixel-crew/actions.html";
  const api = "https://api.github.com/repos/Org/Repo/actions/";
  const shared = url + "#en/Org/Repo/actions/runs/100/attempts/2";
  const jobUrl = runURL + "/job/12";
  const specific = url + "#zh/Org/Repo/actions/runs/100/job/12";
  const job = timed(12, 0, 4, { html_url: jobUrl });
  let mode = "ok";
  const requests = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value) => {
          window.copied = value;
        },
      },
    });
  });
  await p.route("**/*", (r) => {
    const dest = r.request().url();
    if (dest === url || dest === url + "?discard=1")
      return r.fulfill({
        path: join(site, "actions.html"),
        contentType: "text/html",
      });
    requests.push(dest);
    if (dest === api + "jobs/12") return r.fulfill({ json: job });
    if (dest === api + "runs?per_page=50")
      return r.fulfill({ json: { workflow_runs: [sampleRun] } });
    if (dest === api + "runs/100" || dest === api + "runs/100/attempts/2")
      return mode === "failed" ? r.abort() : r.fulfill({ json: sampleRun });
    if (dest === api + "runs/100/attempts/2/jobs?per_page=100")
      return r.fulfill({ json: { jobs: mode === "missing" ? [] : [job] } });
    return r.abort();
  });
  await p.goto(url + "?discard=1#en");
  await p.fill("#repo", runURL + "?extra=1#step:1:2");
  await p.click("#go");
  await p.click(".sharePanel summary");
  const field = p.locator(".sharePanel textarea");
  assert.equal(await field.inputValue(), shared);
  await p.click(".sharePanel button:last-of-type");
  const md = await field.inputValue();
  assert.equal(
    md,
    "[Inspect on Pixel Crew · Run 100 · Attempt 2](" + shared + ")",
  );
  await p.click(".sharePanel button:first-of-type");
  assert.equal(await p.evaluate(() => window.copied), md);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  assert.deepEqual(requests, [
    api + "runs/100",
    api + "runs/100/attempts/2/jobs?per_page=100",
  ]);
  requests.length = 0;
  await p.goto(shared);
  await p.waitForSelector("#destination");
  assert.equal(
    await p.getAttribute("#destination", "href"),
    runURL + "/attempts/2",
  );
  await p.click("#lang");
  assert.equal(p.url(), shared.replace("#en", "#zh"));
  await p.click("#editTarget");
  assert.equal(p.url(), url + "#zh");
  assert(await p.isVisible("#repo"));
  assert.deepEqual(requests, []);
  await p.fill("#repo", jobUrl + "#step:1:2");
  await p.click("#go");
  await p.click(".sharePanel summary");
  assert.equal(await field.inputValue(), specific);
  await p.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error();
    };
  });
  await p.click(".sharePanel button:first-of-type");
  await p
    .getByText(/已选中，请手动复制/)
    .first()
    .waitFor();
  assert.equal(
    await field.evaluate((f) =>
      f.value.slice(f.selectionStart, f.selectionEnd),
    ),
    specific,
  );
  requests.length = 0;
  // An in-tab fragment navigation must not leave a stale result or auto-submit.
  await p.goto(specific);
  await p.waitForSelector("#sharedTarget");
  assert.equal(await p.locator(".sharePanel").count(), 0);
  assert.equal(await p.inputValue("#repo"), jobUrl);
  assert.equal(await p.getAttribute("html", "lang"), "zh-CN");
  assert.deepEqual(requests, []);
  await p.click("#go");
  await p.waitForSelector(".linkedJob");
  assert.deepEqual(requests, [
    api + "jobs/12",
    api + "runs/100/attempts/2",
    api + "runs/100/attempts/2/jobs?per_page=100",
  ]);
  assert.equal(await field.inputValue(), specific);
  mode = "failed";
  await p.click("#go");
  await p.waitForSelector("#state.warning");
  assert.equal(await p.locator(".sharePanel").count(), 0);
  mode = "missing";
  await p.click("#go");
  await p.getByText(/列表中未找到指定作业/).waitFor();
  assert.equal(await p.locator(".sharePanel").count(), 0);
  mode = "ok";
  await p.click("#all");
  await p.click(".inspect");
  await p.click(".sharePanel summary");
  assert.equal(await field.inputValue(), shared.replace("#en", "#zh"));
  assert.deepEqual(errors, []);
});

test("Unpinned or malformed fragments cannot prefill a public check", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "crew-link-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, "site");
  execFileSync(process.execPath, ["tools/build-pages.mjs", site]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage();
  const requests = [];
  await p.route("**/*", (r) => {
    if (r.request().isNavigationRequest())
      return r.fulfill({
        path: join(site, "actions.html"),
        contentType: "text/html",
      });
    requests.push(r.request().url());
    return r.abort();
  });
  const valid = "en/Org/Repo/actions/runs/100";
  for (const [index, hash] of [
    valid,
    valid + "/attempts/0",
    valid + "/job/2?extra=1",
    valid + "/attempts/2#step",
    valid + "/job/9007199254740992",
    "zh/Org/Repo",
    "en/https://github.com/Org/Repo/actions/runs/100/attempts/1",
  ].entries()) {
    await p.goto("https://example.org/" + index + "#" + hash);
    assert.equal(await p.inputValue("#repo"), "");
    assert(await p.isHidden("#sharedTarget"));
  }
  assert.deepEqual(requests, []);
});

async function graphicBoard(t, fixture) {
  const root = mkdtempSync(join(tmpdir(), "crew-graphic-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, "site");
  execFileSync(process.execPath, ["tools/build-pages.mjs", site]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 720 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(6000);
  const url = "https://bingguanqi.github.io/pixel-crew/actions.html";
  const api =
    "https://api.github.com/repos/Org/Repo/actions/runs/100/attempts/2";
  const errors = [],
    requests = [];
  p.on("pageerror", (err) => errors.push(err.message));
  t.after(() => assert.deepEqual(errors, []));
  await p.route("**/*", (r) => {
    const path = r.request().url();
    if (path === url)
      return r.fulfill({
        path: join(site, "actions.html"),
        contentType: "text/html",
      });
    requests.push(path);
    if (path === api)
      return fixture.fail
        ? r.abort()
        : r.fulfill({ json: fixture.run ?? sampleRun });
    if (path === api + "/jobs?per_page=100")
      return r.fulfill({
        json: {
          jobs: fixture.jobs,
          total_count: fixture.total ?? fixture.jobs.length,
        },
      });
    errors.push(path);
    return r.abort();
  });
  const target = url + "#en/Org/Repo/actions/runs/100/attempts/2";
  await p.goto(target);
  assert.deepEqual(requests, []);
  return { p, target, requests, g: p.locator(".graphic") };
}

test("A public attempt exports the Action's two SVGs with an optional, separate README link", async (t) => {
  const jobs = [
    timed(11, 0, 10, { steps: [timed(1, -2, 5), timed(2, 3, 6)] }),
    timed(12, 2, 12, { steps: [timed(3, 4, 8)] }),
    timed(13, 7, 9, { conclusion: "cancelled", steps: [] }),
    timed(14, 8, 10, { conclusion: "skipped" }),
    timed(15, -10, -4, { created_at: timed(0, 0, 0).started_at }),
  ];
  const fixture = { jobs };
  const { p, g, target, requests } = await graphicBoard(t, fixture);
  await p.click("#go");
  await g.locator("summary").press("Enter");
  const img = g.locator("img");
  await img.waitFor();
  await img.evaluate((e) => e.decode());
  assert.match(
    await g.innerText(),
    /Step coverage 8 s · Cross-job overlap 2 s · No step recorded 4 s/,
  );
  assert.match(await g.innerText(), /clipped/);
  const { timeline } = await import("../timeline/summary.mjs");
  const { replayFiles } = await import("../timeline/replay.mjs");
  const { svg } = await timeline(
    {
      GITHUB_REPOSITORY: "Org/Repo",
      GITHUB_RUN_ID: "100",
      GITHUB_RUN_ATTEMPT: "2",
      INPUT_TOKEN: "test-only",
      INPUT_REPLAY: "true",
      GITHUB_API_URL: "https://api.github.com",
    },
    async () => Response.json({ jobs, total_count: jobs.length }),
  );
  const files = replayFiles(svg, false);
  const pic = async () =>
    decodeURIComponent((await img.getAttribute("src")).split(",")[1]);
  assert.equal(await pic(), files["pixel-crew-still.svg"]);
  await g.locator("button").first().click();
  assert.equal(await pic(), svg);
  for (const name of ["pixel-crew.svg", "pixel-crew-still.svg"]) {
    const pending = p.waitForEvent("download");
    await g.locator('a[download="' + name + '"]').click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), name);
    const bytes = readFileSync(await download.path(), "utf8");
    assert.equal(bytes, files[name]);
    assert.doesNotMatch(bytes, /Org\/Repo|github|2026-|private|href|<script/i);
  }
  const field = g.locator("textarea");
  assert.equal(await field.inputValue(), files["embed.md"]);
  await g.locator("input").check();
  assert.equal(
    await field.inputValue(),
    "[" + files["embed.md"].replace(/\n */g, "") + "](" + target + ")\n",
  );
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  await g.locator("input").uncheck();
  assert.equal(await field.inputValue(), files["embed.md"]);
  await p.click("#lang");
  await g.locator("summary").click();
  assert.equal(await g.locator("input").isChecked(), false);
  assert.match(await field.inputValue(), /CI 步骤回放/);
  assert.equal(requests.length, 2);
  fixture.fail = true;
  await p.click("#go");
  await p.waitForSelector("#go:enabled");
  assert.equal(await g.count(), 0);
});

test("Incomplete timing, partial lists and open attempts never export a misleading graphic", async (t) => {
  const ok = timed(1, 0, 10, { steps: [timed(1, 1, 9)] });
  const fixture = { jobs: [ok], total: 101 };
  const { p, g } = await graphicBoard(t, fixture);
  for (const [job, total, reason] of [
    [ok, 101, /complete job list/],
    [timed(1, 0, 1), 1, /step times/],
    [timed(1, 0, 0, { steps: [] }), 1, /positive window/],
    [timed(1, 0, 5, { steps: [timed(2, 5, 1)] }), 1, /step times/],
    [{ ...ok, status: "in_progress" }, 1, /finished jobs/],
  ]) {
    Object.assign(fixture, { jobs: [job], total });
    await p.click("#go");
    await g.locator("summary").click();
    await g.locator("p").waitFor();
    assert.match(await g.innerText(), reason);
    assert.equal(await g.locator("img,a,textarea").count(), 0);
  }
  fixture.run = { ...sampleRun, status: "in_progress" };
  await p.click("#go");
  await p.waitForSelector("#go:enabled");
  assert.equal(await g.count(), 0);
});

test("Repository badges preserve the checked public repository without carrying over filters or a result", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "crew-badge-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, "web");
  execFileSync(process.execPath, ["tools/build-pages.mjs", site]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const p = await b.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 800 },
  });
  p.setDefaultTimeout(7000);
  const base = "https://bingguanqi.github.io/pixel-crew/";
  const url = base + "actions.html";
  const link = url + "#zh/repo/Org/Repo";
  const checked =
    "https://api.github.com/repos/Org/Repo/actions/runs?per_page=50";
  const md = "[![打开 Pixel Crew 构建看板](" + base + "ci.svg)](" + link + ")";
  const requests = [],
    errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  await p.route("**/*", (r) => {
    const dest = r.request().url();
    if (dest === url || dest === url + "?discard=1")
      return r.fulfill({
        path: join(site, "actions.html"),
        contentType: "text/html",
      });
    requests.push(dest);
    if (dest !== checked) return r.fulfill({ status: 404, json: {} });
    return r.fulfill({ json: { workflow_runs: [sampleRun] } });
  });
  await p.goto(url + "?discard=1#zh");
  await p.fill("#repo", "https://github.com/Org/Repo?discard=1#private");
  assert(await p.isHidden("#repoBadge"));
  await p.click("#go");
  await p.click("#repoBadge summary");
  await p.locator("#repoBadge img").evaluate((img) => img.decode());
  const badge = readFileSync(join(site, "ci.svg"), "utf8");
  assert.equal(
    decodeURIComponent(
      (await p.getAttribute("#repoBadge img", "src")).split(",")[1],
    ),
    badge,
  );
  assert.doesNotMatch(
    badge,
    /href|<script|<image|<animate|<foreignObject|url\(/i,
  );
  assert.equal(await p.inputValue("#badgeText"), md);
  await p.selectOption("#branch", "private-branch");
  await p.click("#badgeCopy");
  assert.equal(await p.evaluate(() => window.copied), md);
  await p.click("#badgeFormat");
  assert.equal(await p.inputValue("#badgeText"), link);
  assert.equal(await p.getAttribute("#badgeDestination", "href"), link);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  await p.fill("#repo", "Org/Other");
  assert(await p.isHidden("#repoBadge"));
  assert.equal(await p.inputValue("#badgeText"), "");
  await p.click("#go");
  await p.waitForSelector("#state.warning");
  assert(await p.isHidden("#repoBadge"));
  requests.length = 0;
  await p.goto(link);
  assert.equal(
    await p.getAttribute("#destination", "href"),
    "https://github.com/Org/Repo/actions",
  );
  assert.equal(await p.innerText("#destination"), "Org/Repo");
  assert.match(await p.innerText("#identity"), /50/);
  assert(await p.isHidden("#repoBadge"));
  await p.click("#lang");
  assert.equal(p.url(), link.replace("#zh", "#en"));
  assert.deepEqual(requests, []);
  await p.click("#go");
  await p.waitForSelector("#repoBadge");
  assert.deepEqual(requests, [checked]);
  assert.match(await p.inputValue("#command"), /--github Org\/Repo$/);
  assert.equal(
    await p.inputValue("#badgeText"),
    md
      .replace("#zh", "#en")
      .replace("打开 Pixel Crew 构建看板", "Open the Pixel Crew CI board"),
  );
  assert.deepEqual(errors, []);
});

test("Badge links are explicit and bilingual. Neither docs nor the badge request a GitHub check by themselves", async (t) => {
  const root = mkdtempSync(join(tmpdir(), "crew-invite-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, "site");
  execFileSync(process.execPath, ["tools/build-pages.mjs", site]);
  const b = await chromium.launch();
  t.after(() => b.close());
  const page = await b.newPage({
    locale: "zh-CN",
    viewport: { width: 320, height: 770 },
  });
  page.setDefaultTimeout(7000);
  const requests = [];
  await page.route("**/*", (r) => {
    if (r.request().isNavigationRequest())
      return r.fulfill({
        path: join(site, "actions.html"),
        contentType: "text/html",
      });
    requests.push(r.request().url());
    return r.abort();
  });
  for (const [lang, doc] of [
    ["zh", "README.zh-CN.md"],
    ["en", "README.md"],
  ]) {
    const url =
      "https://bingguanqi.github.io/pixel-crew/actions.html#" +
      lang +
      "/repo/BingGuanqi/pixel-crew";
    assert(readFileSync(doc, "utf8").includes("](docs/ci.svg)](" + url + ")"));
    await page.goto(url);
    await page.waitForSelector("#sharedTarget");
    assert.equal(
      await page.getAttribute("html", "lang"),
      lang === "zh" ? "zh-CN" : "en",
    );
    assert.equal(await page.innerText("#destination"), "BingGuanqi/pixel-crew");
    await page.click("#editTarget");
    assert.equal(
      await page.inputValue("#repo"),
      "https://github.com/BingGuanqi/pixel-crew",
    );
    assert.equal(page.url(), url.split("/repo/")[0]);
  }
  for (const [i, part] of [
    "Org/Repo?extra=1",
    "Org/Repo#branch",
    "Org/Repo/",
    "Org/Repo/actions/runs/2",
    "Org/..",
    "Org/Repo%20",
    "a".repeat(40) + "/b",
  ].entries()) {
    await page.goto("https://example.org/" + i + "#en/repo/" + part);
    assert.equal(await page.inputValue("#repo"), "");
    assert(await page.isHidden("#sharedTarget"));
  }
  assert.deepEqual(requests, []);
});
