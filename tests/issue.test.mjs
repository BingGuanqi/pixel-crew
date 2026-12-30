import { join } from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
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

const deskURL = "https://bingguanqi.github.io/pixel-crew/issue.html";
async function openDesk(t, onRead, location = "#en", width = 320) {
  const folder = mkdtempSync(join(tmpdir(), "issue-desk-"));
  const site = join(folder, "site");
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  execFileSync(process.execPath, ["tools/build-pages.mjs", site]);
  const browser = await chromium.launch();
  const unexpected = [];
  t.after(async () => {
    await browser.close();
    assert.deepEqual(unexpected, []);
  });
  const page = await browser.newPage({
    viewport: { width, height: 790 },
    locale: "zh-CN",
  });
  page.on("pageerror", (e) => unexpected.push(e.message));
  const requests = [];
  await page.route("**/*", (route) => {
    const req = route.request();
    if (req.url() === deskURL)
      return route.fulfill({ path: join(site, "issue.html") });
    if (req.url() === api && req.method() === "GET") {
      requests.push(req);
      return onRead(route, requests.length);
    }
    unexpected.push(req.url());
    return route.abort();
  });
  await page.goto(deskURL + location);
  assert.deepEqual(requests, []);
  return { page, requests };
}
test("Issue desk quotes selected sections and shares only a public locator", async (t) => {
  const body =
    "Intro\n\n## Scope\nKeep focus\n~~~\n## Example in code\n~~~\n\n## Notes\nLater";
  const item = { ...issue, body };
  const { page, requests } = await openDesk(
    t,
    (r) => r.fulfill({ json: item }),
    "#en/example/plant/7",
  );
  for (const [file, lang] of [
    ["README.md", "en"],
    ["README.zh-CN.md", "zh"],
  ]) {
    assert.ok(
      readFileSync(file, "utf8").includes("](" + deskURL + "#" + lang + ")"),
    );
  }
  assert.equal(await page.inputValue("#target"), "example/plant#7");
  await page.locator("#target").press("Enter");
  await page.locator("#draft").waitFor();
  assert.equal(
    await page.inputValue("#goal"),
    issueDraft({ ...item, url }, true).goal,
  );
  assert.equal(await page.locator("#sections input").count(), 3);
  await page.click("#toggle");
  await page.getByLabel("Scope", { exact: true }).check();
  const note = "Check focus after every jump";
  await page.fill("#focus", note);
  const expected = await page.inputValue("#goal");
  assert(expected.includes(note));
  assert.match(expected, /> ## Scope\n> Keep focus/);
  assert.match(expected, /> ## Example in code/);
  assert.doesNotMatch(expected, /Intro|Later/);
  await page.click("#language");
  assert.equal(await page.inputValue("#focus"), note);
  assert.match(await page.inputValue("#goal"), /验收要求/);
  assert.equal(await page.locator("#sections input:checked").count(), 1);
  await page.click("#language");
  assert.equal(await page.inputValue("#goal"), expected);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.click("#share");
  assert.equal(
    await page.inputValue("#fallback"),
    deskURL + "#en/example/plant/7",
  );
  await page.click("#jump");
  const ready = page.waitForEvent("download");
  await page.click("#save");
  const download = await ready;
  assert.equal(download.suggestedFilename(), "pixel-crew-issue-7.txt");
  assert.equal(readFileSync(await download.path(), "utf8"), expected);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  assert.equal(requests.length, 1);
  assert.equal(requests[0].headers().referer, undefined);
  await page.click("#reset");
  assert.equal(await page.inputValue("#goal"), "");
  assert.equal(await page.inputValue("#focus"), "");
  assert.equal(page.url(), deskURL + "#en");
});

test("Issue desk recovers from a PR and rate limit and makes the end of a long issue selectable", async (t) => {
  const item = {
    ...issue,
    body: "Long " + "🌿".repeat(3000) + "\n\nFinal check",
  };
  const { page, requests } = await openDesk(
    t,
    (route, n) =>
      route.fulfill(
        n === 1
          ? { json: { ...issue, pull_request: {} } }
          : n === 2
            ? { status: 429 }
            : { json: item },
      ),
    "#zh",
    1280,
  );
  await page.fill("#target", "not an issue");
  await page.click("#load");
  assert.match(await page.innerText("#notice"), /公开/);
  assert.equal(requests.length, 0);
  await page.fill("#target", url);
  for (const reason of [/拉取请求/, /限制/]) {
    await page.click("#load");
    await page.waitForFunction(() => !document.getElementById("load").disabled);
    assert.match(await page.innerText("#notice"), reason);
    assert.ok(await page.isHidden("#draft"));
  }
  await page.click("#load");
  await page.locator("#trim").waitFor();
  await page.fill("#focus", "验".repeat(500));
  const draft = await page.inputValue("#goal");
  assert(draft.length <= 4000 && draft.isWellFormed());
  assert.match(draft, /已截断/);
  await page.locator("#sections input").first().uncheck();
  assert.ok(await page.isHidden("#trim"));
  assert.match(await page.inputValue("#goal"), /> Final check$/);
  assert.equal(requests.length, 3);
});
