import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

// Share the build and browser process only. Each case gets a fresh, offline
// browser context, download store and file URL.
let browser, bundle;
before(async () => {
  const dir = mkdtempSync(join(tmpdir(), "crew-build-"));
  try {
    const html = join(dir, "compare.html");
    execFileSync(process.execPath, ["tools/build-compare.mjs", html]);
    bundle = readFileSync(html);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  browser = await chromium.launch();
});
after(async () => {
  await browser?.close();
});

async function openTool(t) {
  const root = mkdtempSync(join(tmpdir(), "crew-compare-"));
  let context;
  t.after(async () => {
    try {
      await context?.close();
    } finally {
      rmSync(root, { recursive: true, force: true, maxRetries: 3 });
    }
  });
  const html = join(root, "compare.html");
  writeFileSync(html, bundle);
  const requests = [],
    errors = [];
  context = await browser.newContext({
    locale: "en-US",
    viewport: { width: 320, height: 800 },
    offline: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("file:")) requests.push(r.url());
  });
  // Allow for a cold renderer on shared runners, not slower interactions.
  await page.goto(pathToFileURL(html).href, { timeout: 15000 });
  assert.deepEqual(errors, []);
  const load = async (field, raw) =>
    page.locator("#" + field).setInputFiles({
      name: "private-filename.json",
      mimeType: "application/json",
      buffer: Buffer.from(raw),
    });
  t.after(() => {
    assert.deepEqual(errors, []);
    assert.deepEqual(requests, []);
  });
  return { page, load, root };
}

test("Standalone comparison works offline and exports only field names", async (t) => {
  const { page, load } = await openTool(t);
  const before = {
    name: "private-project",
    scripts: { build: "old executable", test: "unchanged" },
    dependencies: { lib: "private-url" },
    devDependencies: { removed: "1" },
  };
  const after = {
    name: "private-project",
    scripts: { build: "new executable", test: "unchanged" },
    dependencies: { lib: "private-url", helper: "1" },
  };
  await load("before", JSON.stringify(before));
  await load("after", JSON.stringify(after));
  await page.waitForSelector("#report:not([hidden])");
  assert.equal(await page.locator(".entry").count(), 3);
  assert.match(await page.innerText("#stats"), /Changed 1/);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
  const download = page.waitForEvent("download");
  await page.click("#save");
  const output = readFileSync(await (await download).path(), "utf8");
  assert.match(output, /Added 1\ndependencies · "helper"/);
  assert.doesNotMatch(output, /private|executable|unchanged/);
  await page.click("#swap");
  assert.match(await page.innerText(".entry:has(.removed)"), /helper/);
  await page.click("#lang");
  assert.match(await page.innerText("#stats"), /修改 1/);
  await load("after", "invalid");
  await page.waitForSelector(".slot.error");
  assert.equal(await page.isVisible("#report"), false);
  await load("after", JSON.stringify(after));
  await page.waitForSelector("#report:not([hidden])");
  assert.match(await page.innerText("#summary"), /没有变化/);
  await load("before", JSON.stringify({ ...before, name: "other" }));
  await page.waitForSelector("#warning:not(:empty)");
  await page.click("#clear");
  assert.equal(await page.isVisible("#report"), false);
  assert.doesNotMatch(
    await page.innerText("body"),
    /private-project|private-filename/,
  );
});

test("Reject a lockfile and recover each side independently without stale exports", async (t) => {
  const { page, load } = await openTool(t);
  const first = page.locator(".slot").first(),
    second = page.locator(".slot").last();
  const restore = (slot) => slot.locator(".restore").click();
  await load("before", JSON.stringify({ scripts: { test: "one" } }));
  await load("after", JSON.stringify({ scripts: { test: "two" } }));
  await page.waitForSelector("#report:not([hidden])");
  const expected = await page.innerText("#report");
  const lock = JSON.stringify({
    name: "project",
    lockfileVersion: 3,
    packages: {},
  });
  await load("after", lock);
  await page.waitForSelector(".slot.error");
  assert.match(await second.innerText(), /lockfile/);
  assert.equal(await page.isVisible("#save"), false);
  assert.equal(await page.isEnabled("#swap"), false);
  await load("after", "{");
  await page.waitForSelector("#afterHint:text('Invalid JSON')");
  await load("before", "x".repeat(1000001));
  await page.waitForSelector("#beforeHint:text('1 MB')");
  assert.equal(await page.locator(".restore:visible").count(), 2);
  await page.click("#lang");
  await restore(first);
  assert.equal(await page.isVisible("#report"), false);
  assert.equal(await page.innerText("#rows"), "");
  await restore(second);
  assert.equal(await page.evaluate(() => document.activeElement.id), "after");
  await page.click("#lang");
  assert.equal(await page.innerText("#report"), expected);
  await load("after", lock);
  await page.waitForSelector(".slot.error");
  await page.click("#clear");
  assert.equal(await page.isVisible(".restore:visible"), false);
  assert.doesNotMatch(await page.textContent("body"), /private-filename/);
});

test("Paste without clipboard access, correct in place and discard the draft on Escape", async (t) => {
  const { page } = await openTool(t);
  const paste = page.locator(".paste");
  await paste.first().press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "draft");
  await page.fill(
    "#draft",
    '{"name":"hidden","scripts":{"lint":"private command"}}',
  );
  await page.click("#apply");
  assert.equal(await page.inputValue("#draft"), "");
  await paste.last().click();
  for (const [raw, error] of [
    ['{"name":"hidden","lockfileVersion":2}', /lockfile/],
    ['{"scripts":{"lint":false}}', /string/],
    ["{}", /package.json/],
    ["{", /Invalid JSON/],
  ]) {
    await page.fill("#draft", raw);
    await page.click("#apply");
    assert.match(await page.innerText("#pasteError"), error);
    assert.equal(await page.inputValue("#draft"), raw);
  }
  await page.fill(
    "#draft",
    '{"name":"hidden","scripts":{"lint":"new command"}}',
  );
  await page.click("#apply");
  assert.equal(await page.isVisible("dialog"), false);
  assert.match(await page.innerText("#stats"), /Changed 1/);
  await paste.first().click();
  await page.fill("#draft", "private edit");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog", { state: "hidden" });
  assert.equal(await page.inputValue("#draft"), "");
  assert.match(await page.innerText("#stats"), /Changed 1/);
  const download = page.waitForEvent("download");
  await page.click("#save");
  const report = readFileSync(await (await download).path(), "utf8");
  assert.match(report, /scripts · "lint"/);
  assert.doesNotMatch(report, /hidden|private|command/);
});

test("A slow file cannot overwrite a paste or reappear after Clear", async (t) => {
  const { page, load } = await openTool(t);
  await page.evaluate(() => {
    const text = File.prototype.text;
    File.prototype.text = async function () {
      const raw = await text.call(this);
      if (raw.includes("slow"))
        await new Promise((resolve) => (window.release = resolve));
      return raw;
    };
  });
  const slow = async () => {
    await load("before", '{"name":"slow"}');
    await page.waitForFunction(() => !!window.release);
  };
  const finish = async () =>
    page.evaluate(async () => {
      window.release();
      delete window.release;
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  await slow();
  await page.locator(".paste").first().click();
  await page.fill("#draft", '{"name":"pasted"}');
  await page.click("#apply");
  await finish();
  assert.match(await page.innerText("#beforeHint"), /pasted/);
  await slow();
  await page.click("#clear");
  await finish();
  assert.equal(await page.isVisible("#report"), false);
  assert.match(await page.innerText("#beforeHint"), /Drop a JSON/);
});

test("Fixing a broken file in place preserves the baseline and restores export", async (t) => {
  const { page, load, root } = await openTool(t);
  await load(
    "before",
    JSON.stringify({ name: "project", dependencies: { lib: "1" } }),
  );
  await page.waitForSelector(".slot.ready");
  const baseline = await page.innerText("#beforeHint");
  const file = join(root, "package.json");
  writeFileSync(file, '{"dependencies":');
  await page.setInputFiles("#after", file);
  await page.waitForSelector(".slot.error");
  assert.match(await page.innerText("#afterHint"), /Invalid JSON/);
  assert.equal(await page.isVisible("#save"), false);
  // Browsers may skip change events when the same path is still selected.
  assert.equal(await page.inputValue("#after"), "");
  writeFileSync(
    file,
    JSON.stringify({ name: "project", dependencies: { lib: "2" } }),
  );
  await page.setInputFiles("#after", file);
  await page.waitForSelector("#report:not([hidden])");
  assert.equal(await page.innerText("#beforeHint"), baseline);
  assert.equal(await page.locator(".slot.error").count(), 0);
  assert.match(await page.innerText("#afterHint"), /package\.json/);
  const download = page.waitForEvent("download");
  await page.click("#save");
  const report = readFileSync(await (await download).path(), "utf8");
  assert.deepEqual(report.split("\n").filter(Boolean), [
    "Manifest changes",
    "Added 0",
    "Changed 1",
    'dependencies · "lib"',
    "Removed 0",
  ]);
});

test("Keyboard paste advances to the other side and then to the report", async (t) => {
  const { page } = await openTool(t);
  const press = (key) => page.keyboard.press(key);
  const type = (value) => page.keyboard.insertText(value);
  const focus = async (selector) =>
    assert.equal(await page.locator(selector + ":focus").count(), 1, selector);
  await press("Tab");
  await press("Tab");
  await press("Tab");
  await focus(".slot:first-child .paste");
  await press("Enter");
  await type("{");
  await press("Control+Enter");
  await focus("#draft");
  assert.match(await page.innerText("#pasteError"), /Invalid JSON/);
  await type('"scripts":{"build":"first"}}');
  await press("Control+Enter");
  await focus(".slot:last-child .paste");
  await press("Enter");
  await type("discard me");
  await press("Escape");
  await page.waitForSelector("dialog", { state: "hidden" });
  await focus(".slot:last-child .paste");
  await press("Enter");
  assert.equal(await page.inputValue("#draft"), "");
  await type('{"scripts":{"build":"second"}}');
  await press("Meta+Enter");
  await focus("#summary");
  assert.equal(await page.innerText(".entry code"), "build");
  await press("Tab");
  await focus("#save");
  const saved = page.waitForEvent("download");
  await press("Enter");
  assert.equal((await saved).suggestedFilename(), "pixel-crew-changes.txt");
});

test("Page beyond 300 changes and export matches across every page", async (t) => {
  const { page, load } = await openTool(t);
  const old = { scripts: { lint: "old" }, devDependencies: { legacy: "1" } };
  const next = {
    scripts: { lint: "new" },
    dependencies: Object.fromEntries(
      Array.from({ length: 325 }, (_, n) => ["pkg-" + n, "private value"]),
    ),
  };
  await load("before", JSON.stringify(old));
  await load("after", JSON.stringify(next));
  await page.waitForSelector("#review");
  await page.locator("#review").press("Enter");
  assert.equal(await page.innerText("#range"), "1–50 / 327");
  const keys = async () => page.locator(".entry code").allTextContents();
  const names = await keys();
  for (let i = 0; i < 6; i++) {
    await page.locator("#next").press("Enter");
    names.push(...(await keys()));
  }
  assert.deepEqual(names, [
    ...Object.keys(next.dependencies),
    "lint",
    "legacy",
  ]);
  await page.locator("#next").press("Enter");
  assert.equal(await page.innerText("#range"), "301–327 / 327");
  await page.locator("#prev").press("Enter");
  assert.equal(await page.innerText("#range"), "251–300 / 327");
  await page.locator("#back").press("Enter");
  assert.equal(await page.locator("#query:focus").count(), 1);
  await page.keyboard.insertText("PKG-1");
  await page.locator("#next").press("Enter");
  assert.equal(await page.innerText("#range"), "51–100 / 111");
  await page.click("#lang");
  assert.equal(await page.innerText("#range"), "51–100 / 111");
  const download = page.waitForEvent("download");
  await page.click("#save");
  const file = await download;
  assert.equal(file.suggestedFilename(), "pixel-crew-filtered.txt");
  const report = readFileSync(await file.path(), "utf8");
  assert.match(report, /筛选结果/);
  assert.doesNotMatch(report, /private|PKG-1|lint|legacy/);
  assert.deepEqual(
    report.split("\n").filter((s) => s.startsWith("dependencies · ")),
    names
      .filter((name) => name.startsWith("pkg-1"))
      .map((name) => 'dependencies · "' + name + '"'),
  );
  await page.click("#stats .changed");
  assert.equal(await page.innerText("#range"), "没有匹配的变更");
  assert(await page.isDisabled("#save"));
  await page.click("#reset");
  await page.locator("#stats .removed").press("Space");
  assert.deepEqual(await keys(), ["legacy"]);
  await page.click("#swap");
  assert.equal(await page.innerText("#range"), "1–50 / 327");
  await page.fill("#query", "legacy");
  await load("before", "{");
  await page.waitForSelector(".slot.error");
  assert.equal(await page.inputValue("#query"), "");
  assert(await page.isHidden("#save"));
  await page.click(".restore:visible");
  assert.equal(await page.innerText("#range"), "1–50 / 327");
});

test("Tab to Restore after invalid JSON and recover the same report with Enter or Space", async (t) => {
  const { page, load } = await openTool(t);
  await load("before", JSON.stringify({ scripts: { lint: "a" } }));
  await load(
    "after",
    JSON.stringify({ scripts: { lint: "b" }, dependencies: { helper: "1" } }),
  );
  await page.waitForSelector("#report:not([hidden])");
  const expected = await page.innerText("#report");
  const press = (key) => page.keyboard.press(key);
  const download = async () => {
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      press("Enter"),
    ]);
    return readFileSync(await file.path(), "utf8");
  };
  await page.locator("#save").focus();
  const original = await download();
  assert.match(original, /dependencies · "helper"/);
  for (const key of ["Enter", "Space"]) {
    // Start at the file input, where the browser returns after choosing a file.
    await page.locator("#after").focus();
    await load("after", "{");
    await page.waitForSelector("#afterHint:text('Invalid JSON')");
    assert.equal(await page.isVisible("#save"), false);
    await press("Tab");
    await press("Tab");
    const restore = page.locator(".slot:last-child .restore:focus-visible");
    assert.equal(await restore.count(), 1);
    assert.ok(
      await restore.evaluate(
        (el) => parseFloat(getComputedStyle(el).outlineWidth) > 0,
      ),
    );
    await press(key);
    assert.equal(await page.locator("#after:focus").count(), 1);
    assert.equal(await page.isVisible(".slot.error"), false);
    assert.equal(await page.innerText("#report"), expected);
    assert.equal(await page.isVisible("#save"), true);
    assert.equal(await page.isEnabled("#save"), true);
    await press("Tab");
    await press("Tab");
    assert.equal(await page.locator("#review:focus").count(), 1);
    await press("Enter");
    await press("Tab");
    assert.equal(await page.locator("#save:focus").count(), 1);
    assert.equal(await download(), original);
  }
});

test("One file on either side produces a bounded, names-only Markdown handoff", async (t) => {
  const { page, load } = await openTool(t);
  const pkg = {
    name: "private-project",
    version: "private-version",
    scripts: {
      start: "private command",
      prestart: "private-before",
      poststart: "private-after",
      "test:private": "custom",
      test: "value",
      postbuild: "orphan",
      "dev\n# Private": "text",
      TEST: "other",
    },
    dependencies: { "private-module": "private url" },
    devDependencies: { alpha: "1", beta: "2" },
  };
  await load("after", JSON.stringify(pkg));
  await page.waitForSelector("#handoff:not([hidden])");
  assert.equal(await page.isVisible("#report"), false);
  await page.locator("#briefJump").press("Enter");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "briefTitle",
  );
  await page.keyboard.press("Tab");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "briefSave",
  );
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.keyboard.press("Enter"),
  ]);
  assert.equal(file.suggestedFilename(), "pixel-crew-handoff.md");
  const md = readFileSync(await file.path(), "utf8");
  assert.equal(md, await page.textContent("#briefText"));
  assert.match(md, /Scripts 8 · Dependencies 1 · Dev dependencies 2/);
  assert.match(md, /Related names · prestart · poststart/);
  assert.match(md, /Other script names omitted · 4/);
  assert.match(md, /Check whether a build is needed/);
  assert.equal(md.match(/- \[ \]/g).length, 3);
  assert.doesNotMatch(md, /private|postbuild|orphan|command|alpha|beta/i);
  assert.doesNotMatch(md, /TEST/);
  await page.click("#swap");
  assert.equal(await page.textContent("#briefText"), md);
  assert.match(await page.textContent("#briefOrigin"), /Baseline/);
  await page.click("#lang");
  assert.match(
    await page.textContent("#briefText"),
    /脚本 8 · 运行依赖 1 · 开发依赖 2/,
  );
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    0,
  );
});

test("A pair follows the new version even when filtered, restored or swapped", async (t) => {
  const { page, load } = await openTool(t);
  await load("before", JSON.stringify({ scripts: { dev: "secret" } }));
  await page.waitForSelector("#briefSave");
  const first = await page.textContent("#briefText");
  await load(
    "after",
    JSON.stringify({ scripts: { build: "hidden", prebuild: "hidden" } }),
  );
  await page.waitForSelector("#save");
  await page.fill("#query", "dev");
  assert.match(await page.textContent("#briefJump"), /New version/);
  const second = await page.textContent("#briefText");
  assert.match(second, /prebuild/);
  assert.doesNotMatch(second, /`dev`/);
  await page.click("#swap");
  assert.equal(await page.textContent("#briefText"), first);
  await load("before", "{");
  await page.waitForSelector(".slot.error");
  assert.equal(await page.textContent("#briefText"), "");
  assert.equal(await page.isVisible("#briefSave"), false);
  await page.click(".restore:visible");
  assert.equal(await page.textContent("#briefText"), first);
  await page.click("#clear");
  assert.equal(await page.textContent("#briefText"), "");
  assert.equal(await page.locator(".role").count(), 0);
});

test("Clearing a pending replacement cannot revive an older handoff", async (t) => {
  const { page, load } = await openTool(t);
  await load("before", JSON.stringify({ scripts: { test: "ignored" } }));
  await page.waitForSelector("#briefSave");
  await page.evaluate(() => {
    File.prototype.text = () =>
      new Promise((resolve) => (window.finish = resolve));
  });
  await load("before", "late");
  await page.waitForFunction(() => !!window.finish);
  assert.equal(await page.textContent("#briefText"), "");
  await page.click("#clear");
  await page.evaluate(() => window.finish('{"scripts":{"start":"late"}}'));
  assert.equal(await page.isVisible("#briefSave"), false);
  assert.equal(await page.textContent("#briefText"), "");
});

async function downloadText(page, button, filename) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.click(button),
  ]);
  assert.equal(file.suggestedFilename(), filename);
  return readFileSync(await file.path(), "utf8");
}
test("A handoff needs three checks and an explicit decision, which can be reopened", async (t) => {
  const { page, load } = await openTool(t);
  await load(
    "before",
    JSON.stringify({ scripts: { start: "private", test: "private" } }),
  );
  const checked = page.locator(".decision .checked");
  const action = page.locator("#managerAction");
  for (let i = 0; i < 3; i++) {
    assert(await action.isDisabled());
    await checked.nth(i).press("Space");
    assert.equal(await checked.nth(i).getAttribute("aria-pressed"), "true");
  }
  assert.equal(await action.isDisabled(), false);
  assert.doesNotMatch(await page.innerText("#briefText"), /approved/i);
  await action.press("Enter");
  const md = await downloadText(
    page,
    "#saveApproval",
    "pixel-crew-approved.md",
  );
  assert.equal(md, await page.textContent("#briefText"));
  assert.match(md, /Handoff approved by the reviewer/);
  assert.equal(md.match(/- \[x\]/g).length, 3);
  assert.match(md, /No scripts ran/);
  assert.ok(!md.includes("private"));
  await page.click("#lang");
  assert.match(await page.textContent("#progress"), /已人工批准/);
  await action.click();
  assert.equal(await page.isVisible("#saveApproval"), false);
  assert.doesNotMatch(await page.textContent("#briefText"), /已人工批准/);
  await action.click();
  await checked.first().click();
  assert(await action.isDisabled());
  assert.equal(await page.isVisible("#saveApproval"), false);
  assert.doesNotMatch(await page.textContent("#briefText"), /已人工批准/);
  assert.equal(
    await page.locator('.decision [aria-pressed="true"]').count(),
    2,
  );
});

test("Task export includes only flagged roles and selected fixed names, with manual copy fallback", async (t) => {
  const { page, load } = await openTool(t);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async () => {
          throw Error("unavailable");
        },
      },
    }),
  );
  await load(
    "after",
    JSON.stringify({
      name: "private-project",
      scripts: {
        dev: "private",
        test: "private",
        pretest: "private",
        build: "private",
        "test:internal": "private",
      },
      dependencies: { "dep-canary-927": "private" },
    }),
  );
  await page.locator(".checked").first().click();
  await page.locator(".follow").nth(1).click();
  await page.click("#managerAction");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "taskText",
  );
  const draft = await page.inputValue("#taskText");
  assert.match(draft, /## Check/);
  assert.match(draft, /pretest/);
  assert.doesNotMatch(
    draft,
    /## Build|## Launch|dev|private|internal|dep-canary-927|approved/i,
  );
  assert.equal(
    await downloadText(page, "#saveTask", "pixel-crew-follow-up.md"),
    draft,
  );
  await page.click("#copyTask");
  await page.waitForSelector("#copyStatus:not(:empty)");
  assert.equal(
    await page
      .locator("#taskText")
      .evaluate((e) => e.value.slice(e.selectionStart, e.selectionEnd)),
    draft,
  );
  await page.locator(".follow").last().click();
  assert.equal(await page.inputValue("#taskText"), "");
  assert.equal(await page.isVisible("#saveTask"), false);
  await page.click("#managerAction");
  assert.match(await page.inputValue("#taskText"), /## Build/);
  assert.match(await page.textContent("#briefText"), /Follow up · /);
  assert.equal(await page.isVisible("#saveApproval"), false);
  await page.click("#lang");
  assert.match(await page.inputValue("#taskText"), /## 构建/);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    0,
  );
});

test("Approval follows the exact reviewed input, even on a same-name and version replacement", async (t) => {
  const { page, load } = await openTool(t);
  const pkg = (cmd) =>
    JSON.stringify({ name: "project", version: "1", scripts: { start: cmd } });
  await load("after", pkg("old"));
  await page.waitForSelector(".checked");
  for (const btn of await page.locator(".checked").all()) await btn.click();
  await page.click("#managerAction");
  await load("before", pkg("baseline"));
  await page.waitForSelector("#save");
  await page.fill("#query", "none");
  assert(await page.isVisible("#saveApproval"));
  await load("after", "{");
  await page.waitForSelector(".slot.error");
  assert.equal(await page.textContent("#briefText"), "");
  assert.equal(await page.isVisible("#saveApproval"), false);
  await page.click(".restore:visible");
  assert(await page.isVisible("#saveApproval"));
  await load("after", pkg("new"));
  await page.waitForSelector("#save");
  assert(await page.isDisabled("#managerAction"));
  assert.equal(await page.isVisible("#saveApproval"), false);
  assert.equal(
    await page.locator('.decision [aria-pressed="true"]').count(),
    0,
  );
  await page.locator(".follow").first().click();
  await page.click("#managerAction");
  await page.click("#swap");
  assert.equal(await page.inputValue("#taskText"), "");
  assert(await page.isDisabled("#managerAction"));
});
test("An old clipboard response cannot announce a copy of a different task", async (t) => {
  const { page, load } = await openTool(t);
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (value) =>
          new Promise((resolve) => {
            window.sent = value;
            window.finish = resolve;
          }),
      },
    }),
  );
  await load("before", JSON.stringify({ scripts: { start: "private" } }));
  await page.locator(".follow").first().click();
  await page.click("#managerAction");
  await page.click("#copyTask");
  assert.equal(
    await page.evaluate(() => window.sent),
    await page.inputValue("#taskText"),
  );
  await page.locator(".follow").last().click();
  await page.click("#managerAction");
  await page.evaluate(() => window.finish());
  assert.equal(await page.innerText("#copyStatus"), "");
  await page.click("#clear");
  assert.equal(await page.inputValue("#taskText"), "");
  assert.equal(await page.textContent("#briefText"), "");
});

async function openHandoff(t, lang, width) {
  const dir = mkdtempSync(join(tmpdir(), "handoff-site-"));
  const out = join(dir, "site");
  const page = await browser.newPage({
    locale: lang === "zh" ? "en-US" : "zh-CN",
    viewport: { width, height: 800 },
  });
  const unexpected = [];
  t.after(async () => {
    await page.close();
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    assert.deepEqual(unexpected, []);
  });
  execFileSync(process.execPath, ["tools/build-pages.mjs", out]);
  const root = "https://bingguanqi.github.io/pixel-crew/";
  const url = root + "handoff.html";
  page.on("pageerror", (e) => unexpected.push(e.message));
  await page.route("**/*", (route) => {
    const req = route.request();
    if (req.isNavigationRequest() && [root, url].includes(req.url()))
      return route.fulfill({
        path: join(out, req.url() === root ? "index.html" : "handoff.html"),
        contentType: "text/html",
      });
    unexpected.push(req.url());
    return route.abort();
  });
  const doc = readFileSync(
    lang === "zh" ? "README.zh-CN.md" : "README.md",
    "utf8",
  );
  assert(doc.includes("](" + url + "#" + lang + ")"));
  await page.goto(url + "#" + lang);
  assert.equal(
    await page.getAttribute("html", "lang"),
    lang === "zh" ? "zh-CN" : "en",
  );
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    width,
  );
  assert(await page.isHidden("#handoff"));
  assert(await page.isHidden("#after"));
  return { page, root, url };
}

test("The recorded job leads to a separate handoff from the published project declarations", async (t) => {
  const { page, root, url } = await openHandoff(t, "zh", 320);
  const project = JSON.parse(readFileSync("package.json", "utf8"));
  const fields = await page.evaluate(() => JSON.parse(bundledProject));
  for (const key of [
    "name",
    "version",
    "scripts",
    "dependencies",
    "devDependencies",
  ])
    assert.deepEqual(fields[key], project[key]);
  await page.click("#tour");
  await page.waitForURL(root + "#zh");
  await page.click("#showFinal");
  await page.click("#approve");
  await page.click("#handoff");
  await page.waitForURL(url + "#zh");
  await page.click("#useProject");
  assert.equal(
    await page.evaluate(() => document.activeElement.id),
    "briefTitle",
  );
  assert.equal(
    await page.getAttribute("#briefOrigin a", "href"),
    "https://github.com/BingGuanqi/pixel-crew/blob/v" +
      project.version +
      "/package.json",
  );
  assert.deepEqual(await page.locator(".role code").allTextContents(), [
    "start",
    "test",
  ]);
  assert(await page.isDisabled("#managerAction"));
  await page.locator(".follow").last().click();
  await page.click("#managerAction");
  assert.match(await page.inputValue("#taskText"), /## 构建/);
  assert.doesNotMatch(await page.inputValue("#taskText"), /## 启动|## 检查/);
  await page.click("#lang");
  assert.equal(page.url(), url + "#en");
  assert.match(await page.inputValue("#taskText"), /## Build/);
  for (const check of await page.locator(".checked").all()) await check.click();
  assert(await page.isHidden("#followUp"));
  await page.click("#managerAction");
  await page.click("#briefLabel");
  assert.match(await page.innerText("#briefText"), /Handoff approved/);
  await page.click("#clear");
  assert(await page.isHidden("#handoff"));
  await page.click("#useProject");
  assert(await page.isDisabled("#managerAction"));
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    320,
  );
});

test("Hand off a local file without requests and keep approval tied to the selected version", async (t) => {
  const { page, url } = await openHandoff(t, "en", 1100);
  const manifest = {
    name: "not-for-export",
    scripts: {
      dev: "local-command",
      predev: "local-setup",
      special: "custom",
      build: "compile",
    },
    dependencies: { "other-private": "1" },
  };
  const file = (pkg) => ({
    name: "project-local.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(pkg)),
  });
  await page.setInputFiles("#before", file({ lockfileVersion: 3 }));
  await page.waitForSelector(".slot.error");
  assert(await page.isHidden("#handoff"));
  await page.setInputFiles("#before", file(manifest));
  await page.waitForSelector("#handoff");
  assert.deepEqual(await page.locator(".role code").allTextContents(), [
    "dev",
    "build",
  ]);
  assert.match(await page.innerText("#briefOrigin"), /not-for-export/);
  assert.equal(await page.locator("#briefOrigin a").count(), 0);
  for (const btn of await page.locator(".checked").all()) await btn.click();
  await page.click("#managerAction");
  const pending = page.waitForEvent("download");
  await page.click("#saveApproval");
  const receipt = readFileSync(await (await pending).path(), "utf8");
  assert.match(receipt, /Handoff approved/);
  assert.match(receipt, /predev/);
  assert.doesNotMatch(
    receipt,
    /not-for-export|local-command|project-local|local-setup|special|other-private/,
  );
  await page.locator(".paste").last().click();
  await page.fill(
    "#draft",
    JSON.stringify({ ...manifest, scripts: { test: "other" } }),
  );
  await page.click("#apply");
  assert(await page.isVisible("#report"));
  assert.deepEqual(await page.locator(".role code").allTextContents(), [
    "test",
  ]);
  assert(await page.isDisabled("#managerAction"));
  assert(await page.isHidden("#saveApproval"));
  assert.equal(page.url(), url + "#en");
  await page.reload();
  assert(await page.isHidden("#handoff"));
  assert.equal(await page.inputValue("#draft"), "");
});
