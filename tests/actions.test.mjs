import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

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
                    name: "Windows",
                    status: "completed",
                    conclusion: "success",
                  },
                  {
                    id: 14,
                    name: "Linux",
                    status: "completed",
                    conclusion: "success",
                  },
                  {
                    id: 15,
                    name: "macOS",
                    status: "completed",
                    conclusion: "cancelled",
                    steps: [],
                  },
                ]
              : [
                  {
                    id: 5,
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
  await page.click("#officeTitle");
  assert.match(
    await page.inputValue("#command"),
    /^npx https:\/\/github\.com\/BingGuanqi\/pixel-crew\/releases\/download\/v[0-9.]+\/pixel-crew\.tgz --github Org\/App$/,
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
  await page.click(".details summary");
  assert.match(await box.innerText(), /Windows/);
  await page.click("#lang");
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
