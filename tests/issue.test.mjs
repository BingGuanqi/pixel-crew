import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { issueTarget, issueDraft, readIssue } from "../public/issue.js";

const url = "https://github.com/example/plant/issues/7";
const api = "https://api.github.com/repos/example/plant/issues/7";
const issue = {
  html_url: url,
  number: 7,
  title: "Keep focus",
  body: "Line one\r\n</textarea><img src=x>\u202e\n\u0000End",
};

test("Public issue links and shorthand resolve to one anonymous request", async () => {
  assert.deepEqual(issueTarget(url + "/"), issueTarget(" example/plant#7 "));
  for (const bad of [
    "example/plant#0",
    "e/..#1",
    "x/y#9007199254740992",
    url + "?q=x",
    url + "#comment",
    url.replace("github.com", "other.test"),
    url.replace("issues", "pull"),
    "https://user@github.com/x/y/issues/7",
  ]) {
    await assert.rejects(
      readIssue(bad, undefined, () => assert.fail()),
      /invalid/,
    );
  }
  const item = await readIssue(
    "example/plant#7",
    undefined,
    async (path, options) => {
      assert.equal(path, api);
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.referrerPolicy, "no-referrer");
      return Response.json(issue);
    },
  );
  assert.equal(item.body, "Line one\n</textarea><img src=x>\nEnd");
  assert.equal(item.url, url);
});
test("Issue previews reject PRs, unrelated content and rate limits", async () => {
  for (const [patch, reason] of [
    [{ pull_request: {} }, /pr/],
    [{ number: 3 }, /missing/],
    [{ html_url: url + "5" }, /missing/],
    [{ body: 2 }, /missing/],
  ]) {
    await assert.rejects(
      readIssue(url, undefined, async () =>
        Response.json({ ...issue, ...patch }),
      ),
      reason,
    );
  }
  for (const status of [403, 429, 404]) {
    await assert.rejects(
      readIssue(url, undefined, async () => new Response(null, { status })),
      status === 404 ? /missing/ : /limited/,
    );
  }
});
test("Quoted issue text fits the goal limit and makes truncation visible", () => {
  for (const english of [true, false]) {
    const draft = issueDraft({ ...issue, url }, english);
    assert(!draft.truncated);
    assert(draft.goal.includes("> Keep focus"));
    for (const offset of ["", "X"]) {
      const result = issueDraft(
        { ...issue, url, body: offset + "🌻".repeat(3000) },
        english,
      );
      assert(
        result.truncated &&
          result.goal.length <= 4000 &&
          result.goal.isWellFormed(),
      );
      assert.match(result.goal, english ? /excerpt only/ : /已截断/);
    }
  }
});
test("Office previews a public issue only on request, then schedules the edited QA plan without tools", async (t) => {
  const store = mkdtempSync(tmpdir() + "/crew-issue-");
  const port = 46200 + (process.pid % 2000);
  const office = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {
      PATH: store,
      HOME: store,
      USERPROFILE: store,
      CREW_DATA: store,
      PORT: String(port),
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(async () => {
    if (child.exitCode === null && !child.signalCode) {
      const ended = once(child, "exit");
      child.kill();
      await ended;
    }
    rmSync(store, { recursive: true, force: true, maxRetries: 3 });
  });
  await once(child.stdout, "data");
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 720 },
  });
  const requests = [],
    posts = [];
  page.on("request", (r) => {
    if (r.method() === "POST") posts.push(r.postDataJSON());
  });
  await page.route("https://api.github.com/**", async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      json: requests.length === 1 ? { ...issue, pull_request: {} } : issue,
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto(office);
  await page.click("#new");
  await page.click("[data-a=openIssue]");
  await page.fill("#issueForm input", url);
  assert.deepEqual(requests, []);
  await page.click("#issueForm .primary");
  await page.getByText(/This is a pull request/).waitFor();
  await page.click("#issueForm .primary");
  const goal = await page.inputValue("#dispatch textarea");
  assert.match(goal, /> <\/textarea><img src=x>/);
  assert.equal(await page.locator("#dispatch img[src=x]").count(), 0);
  assert.deepEqual(requests, [api, api]);
  assert.deepEqual(posts, []);
  assert.equal(await page.isChecked("#useTools"), false);
  assert.equal(await page.inputValue("#dept"), "qa");
  assert.equal(await page.locator("#picks input:checked").count(), 2);
  assert(
    await page
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth),
  );
  await page.fill("#dispatch textarea", goal + "\nEdit");
  await page.fill("#dispatch input[type=datetime-local]", "2099-01-01T12:00");
  const response = page.waitForResponse(
    (r) => r.url() === office + "/api" && r.request().method() === "POST",
  );
  await page.click("#dispatch .primary");
  assert.equal((await response).status(), 200);
  assert.equal(posts.length, 1);
  const [job] = (await (await fetch(office + "/api")).json()).jobs;
  assert.equal(job.useTools, false);
  assert.equal(job.goal, goal + "\nEdit");
  assert.deepEqual(
    job.team.map((a) => a.id),
    ["staff-4", "staff-5", "review-b"],
  );
});
