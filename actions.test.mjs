import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync } from "node:fs";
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
  await page.route("https://**/*", (route) => {
    requests.push(route.request().url());
    if (mode !== 200) return route.fulfill({ status: mode, body: "" });
    return route.fulfill({
      json: route.request().url().includes("/jobs?")
        ? {
            jobs: [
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
  mode = 429;
  await page.click("#go");
  await page.getByText(/上限/).waitFor();
  assert.equal(await page.locator(".run").count(), 0);
  assert.deepEqual(errors, []);
});
