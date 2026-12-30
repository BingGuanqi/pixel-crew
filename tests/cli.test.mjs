import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync, execFileSync } from "node:child_process";
import { once } from "node:events";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { checkDocs } from "../tools/desktop/docs.mjs";
import { join } from "node:path";
import { chromium } from "playwright";

test(
  "Pack, install outside the source tree and reopen an approved job",
  // Three bounded npm commands, Chromium and repeated cold starts share
  // this outer deadline. Keep each command and UI action timeout separate.
  { timeout: ["win32", "darwin"].includes(process.platform) ? 120000 : 60000 },
  async (t) => {
    let stage = "package and install",
      started = performance.now();
    function nextStage(name) {
      const now = performance.now();
      t.diagnostic(`${stage} took ${Math.round(now - started)} ms`);
      stage = name;
      started = now;
    }
    t.after(() => {
      if (stage)
        t.diagnostic(
          `Stopped during ${stage} after ${Math.round(performance.now() - started)} ms`,
        );
    });
    const home = mkdtempSync(join(tmpdir(), "crew install "));
    let stopService;
    t.after(async () => {
      // Windows holds the SQLite file open until the service exits.
      await stopService?.();
      rmSync(home, { recursive: true, force: true, maxRetries: 3 });
    });
    const npm = (...args) => {
      const started = performance.now();
      const installing = process.platform === "win32" && args[0] === "install";
      try {
        return execFileSync(
          process.execPath,
          [process.env.npm_execpath, ...args],
          {
            encoding: "utf8",
            timeout: installing ? 60000 : 25000,
          },
        );
      } finally {
        const elapsed = Math.round(performance.now() - started);
        t.diagnostic(`npm ${args[0]} took ${elapsed} ms`);
      }
    };
    const [pkg] = JSON.parse(
      npm("pack", "--ignore-scripts", "--json", "--pack-destination", home),
    );
    const included = new Set(pkg.files.map(({ path }) => path));
    const listed = JSON.parse(
      readFileSync("package.json", "utf8"),
    ).files.filter(
      (name) =>
        name === "tools/replay/desks.js" ||
        name === "tools/trace/pixel-crew-replay/scripts/parse.mjs" ||
        /^lib\/(?:[a-z]+\.mjs|icons\.json)$/.test(name) ||
        /^docs\/[a-z0-9-]+\.(md|png|gif|svg)$/.test(name),
    );
    for (const name of listed) assert(included.has(name), name);
    for (const { path } of pkg.files) {
      if (listed.includes(path)) continue;
      assert.match(
        path,
        /^(CONTRIBUTING\.md|LICENSE|LUCIDE-LICENSE\.txt|README(\.zh-CN)?\.md|package\.json|(cli|server|verify)\.mjs|public\/[\w.-]+\.(css|html|js)|skills\/crew-audit\/(SKILL.md|tools.mjs))$/,
      );
    }
    npm(
      "install",
      "--prefix",
      home,
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--offline",
      join(home, pkg.filename),
    );
    assert(!existsSync(join(home, "node_modules", "lucide-static")));
    // Exercise npm's generated launcher (including the .cmd shim on Windows).
    // Run offline so a missing local binary cannot fetch a registry namesake.
    assert.match(
      npm("exec", "--offline", "--prefix", home, "--", "pixel-crew", "--help"),
      /--project/,
    );
    const installed = join(home, "node_modules", "pixel-crew");
    checkDocs(installed);
    const bin = join(installed, "cli.mjs");
    const options = {
      cwd: home,
      env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
    };
    assert.match(
      execFileSync(process.execPath, [bin, "--help"], options).toString(),
      /--project/,
    );
    for (const flag of ["--version", "-v"]) {
      assert.equal(
        execFileSync(process.execPath, [bin, flag], options).toString().trim(),
        pkg.version,
      );
    }
    const data = join(home, ".pixel-crew");
    for (const flag of ["--data", "--project"]) {
      const invalid = spawnSync(process.execPath, [bin, flag, ""], {
        ...options,
        env: { ...options.env, CREW_DATA: data, CREW_PROJECT: home },
        timeout: 8000,
        encoding: "utf8",
      });
      assert.equal(invalid.status, 1, invalid.stderr);
      assert.ok(invalid.stderr.includes(flag + " needs a non-empty directory"));
    }
    assert(!existsSync(data));
    const port = String(31000 + (process.pid % 5000));
    const url = "http://127.0.0.1:" + port;
    async function start(...args) {
      const child = spawn(process.execPath, [bin, "--port", port, ...args], {
        ...options,
        stdio: ["ignore", "pipe", "inherit"],
      });
      const stop = async () => {
        if (child.exitCode === null && !child.signalCode) {
          const done = once(child, "exit");
          child.kill();
          await done;
        }
      };
      stopService = stop;
      const [line] = await once(child.stdout, "data");
      assert(line.toString().includes(url));
      return stop;
    }
    nextStage("bundled snapshot and draft");
    const stop = await start();
    const b = await chromium.launch();
    t.after(() => b.close());
    const p = await b.newPage({ locale: "en-US" });
    p.setDefaultTimeout(8000);
    const firstJob = p.locator("#current [data-a=flowdaily]");
    // A slow first read must not offer a new job before the office knows
    // whether this user already has one waiting for review.
    const pending = Promise.withResolvers();
    const requested = Promise.withResolvers();
    await p.route(
      "**/api",
      async (route) => {
        requested.resolve();
        await pending.promise;
        await route.continue();
      },
      { times: 1 },
    );
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await requested.promise;
    const initial = await firstJob.count();
    pending.resolve();
    assert.equal(
      initial,
      0,
      "No snapshot button while the first API read is in flight",
    );
    assert.match(await (await fetch(url + "/icons/users.svg")).text(), /<svg/);
    await firstJob.waitFor();
    const officePath = await p
      .locator("#columns .sessionLink")
      .getAttribute("href");
    assert.equal(officePath, "/sessions.html#en");
    const office = await fetch(url + officePath);
    assert.equal(office.status, 200);
    assert.match(await office.text(), /async function parseLog/);
    await firstJob.focus();
    await p.evaluate(() =>
      document.dispatchEvent(new Event("fullscreenchange")),
    );
    assert(
      await firstJob.evaluate((el) => el === document.activeElement),
      "Unchanged job actions keep focus across office redraws",
    );
    for (const [width, height] of [
      [1280, 720],
      [390, 844],
      [360, 740],
      [320, 568],
    ]) {
      await p.setViewportSize({ width, height });
      const box = await firstJob.boundingBox();
      assert(
        box.x >= 0 &&
          box.x + box.width <= width &&
          box.y >= 0 &&
          box.y + box.height <= height,
        "First snapshot must be visible without scrolling at " + width,
      );
      assert.equal(
        await p
          .locator("#current small")
          .evaluate((el) => el.scrollWidth <= el.clientWidth),
        true,
      );
    }
    await p.click("nav [data-a=view5]");
    assert.equal(await p.locator("#current").isVisible(), false);
    await p.click("nav [data-a=view0]");
    await firstJob.focus();
    await firstJob.press("Enter");
    await p.click("[data-a=rundaily]");
    assert.equal(
      (await (await fetch(url + "/api")).json()).approvedScripts,
      undefined,
    );
    const jump = p.locator("dialog .jumpReview");
    await jump.press("Enter");
    await p.keyboard.press("Enter");
    assert(
      await p
        .locator(".reviewActions")
        .evaluate((el) => el === document.activeElement),
    );
    const accept = p.locator("[data-a=accept]");
    const visible = await accept.boundingBox();
    const header = await p.locator(".dialogHead").boundingBox();
    assert(
      visible.y >= header.y + header.height &&
        visible.y + visible.height <= 568,
    );
    assert.equal(
      (await (await fetch(url + "/api")).json()).jobs[0].status,
      "review",
    );
    await p.keyboard.press("Tab");
    assert(await accept.evaluate((el) => el === document.activeElement));
    await p.click("[data-a=accept]");
    await p.waitForSelector("dialog", { state: "hidden" });
    const card = p.locator("#columns .briefCard");
    await card.waitFor();
    const posts = [];
    p.on("request", (r) => {
      if (r.method() === "POST") posts.push(r.postDataJSON().action);
    });
    await card.focus();
    await p.keyboard.press("Enter");
    assert.match(
      await p.inputValue("#dispatch textarea"),
      /\["start","test"\]/,
    );
    assert.equal(await p.inputValue("#strategy"), "solo");
    assert.equal(await p.locator("#strategy option").count(), 1);
    assert.equal(await p.inputValue("#picks select"), "staff-2");
    assert.ok(await p.isDisabled("#useTools"));
    assert.ok(!(await p.isChecked("#useTools")));
    assert.ok(
      await p
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    );
    await p.keyboard.press("Escape");
    await p.waitForFunction(() =>
      document.activeElement?.matches(".briefCard"),
    );
    await p.click("#new");
    await p.click("dialog .briefCard");
    await p.click(".changeModel");
    await p.selectOption("[name=provider]", "claude");
    await p.fill("[name=model]", "sonnet");
    await p.click("#orderModel .primary");
    assert.match(
      await p.inputValue("#dispatch textarea"),
      /\["start","test"\]/,
    );
    assert.match(await p.innerText(".routeCard"), /sonnet/);
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.deepEqual(posts, []);
    await p.click("nav [data-a=view0]");
    await p.waitForSelector("#factory + #current [data-a=flowdaily]");
    await p.reload();
    await p.waitForSelector("#factory + #current [data-a=flowdaily]");
    assert.equal(await p.locator("#current.firstJob").count(), 0);
    await p.close();
    await stop();
    assert(existsSync(join(data, "jobs.json")));
    nextStage("custom project and approvals");
    mkdirSync(join(home, "my project"));
    writeFileSync(
      join(home, "my project", "package.json"),
      JSON.stringify({ name: "another-project", version: "2.1.0" }),
    );
    const stopProject = await start("--project", "my project");
    const { jobs } = await (await fetch(url + "/api")).json();
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].status, "complete");
    assert.match(jobs[0].review.result, /pixel-crew/);
    async function expectProject(name) {
      for (let i = 0; i < 80; i++) {
        const snapshot = await (await fetch(url + "/snapshot")).json();
        if (snapshot.time) {
          assert.equal(snapshot.items[0].title.split(" · ")[0], name);
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      assert.fail("The office did not finish reading the selected project");
    }
    await expectProject("another-project");
    assert.equal(
      (await (await fetch(url + "/api")).json()).approvedScripts,
      undefined,
    );
    const project = join(home, "my project", "package.json");
    const load = async () => {
      const page = await b.newPage({
        locale: "en-US",
        viewport: { width: 390, height: 800 },
      });
      page.setDefaultTimeout(7000);
      await page.goto(url);
      await page.waitForSelector(".s3");
      return page;
    };
    const run = async (page) => {
      await page.click("[data-a=new]");
      await page.click("dialog [data-a=flowdaily]");
      await page.click("[data-a=rundaily]");
      await page.waitForSelector("[data-a=accept]");
      return (await (await fetch(url + "/api")).json()).jobs.at(-1);
    };
    const first = await load();
    await first.click("#tools [data-a=settings]");
    assert.equal(
      await first.innerText("dialog .officeVersion"),
      "Pixel Crew v" + pkg.version,
    );
    assert.equal(
      await first
        .locator("dialog")
        .evaluate((d) => d.scrollWidth <= d.clientWidth),
      true,
    );
    await first.click("dialog [data-a=close]");
    const newProject = first.locator("#current.firstJob [data-a=flowdaily]");
    await newProject.waitFor();
    assert.match(await first.innerText("#current"), /another-project · 2.1.0/);
    assert((await newProject.boundingBox()).y < 800);
    await newProject.click();
    assert.match(
      await first.innerText(".snapshotSource"),
      /Selected project.*package.json/s,
    );
    assert.match(await first.innerText(".snapshotSource"), /Scripts 0/);
    await first.click("[data-a=rundaily]");
    await first.waitForSelector("[data-a=accept]");
    const before = (await (await fetch(url + "/api")).json()).jobs.at(-1);
    assert.equal(before.comparison.baseline, null);
    await first.click("[data-a=accept]");
    await first.waitForSelector("dialog", { state: "hidden" });
    await first.close();
    await stopProject();
    writeFileSync(
      project,
      JSON.stringify({
        name: "another-project",
        version: "2.2.0",
        scripts: { lint: "private-script-content" },
        dependencies: { helper: "file:private-location" },
      }),
    );
    await start("--project", "my project");
    const second = await load();
    assert.match(await second.innerText("#current"), /another-project · 2.2.0/);
    assert.match(await second.innerText("#current"), /Compare snapshot/);
    const after = await run(second);
    assert.equal(after.comparison.baseline, before.id);
    assert.deepEqual(
      (await (await fetch(url + "/api")).json()).approvedScripts,
      { id: before.id, names: [], total: 0 },
    );
    assert.equal(after.comparison.changes.added.length, 2);
    assert.equal(after.calls, undefined);
    assert.match(await second.innerText(".manifestDiff"), /Added 2/);
    assert.equal(await second.locator(".manifestDiff li").count(), 2);
    assert.match(after.review.result, /added · scripts · "lint"/);
    for (const endpoint of ["/api", "/snapshot"]) {
      assert.doesNotMatch(
        await (await fetch(url + endpoint)).text(),
        /private-script-content|private-location|"manifest":|"fields":/,
      );
    }
    assert.doesNotMatch(
      readFileSync(join(data, "jobs.json"), "utf8"),
      /private-script-content|private-location/,
    );
    await second.click(".manifestDiff .link");
    await second.waitForSelector("dialog .manifestDiff strong");
    assert.match(
      await second.innerText(".manifestDiff"),
      /First comparable snapshot/,
    );
    await second.goto(url + "/#job=" + after.id);
    const currentState = async () => await (await fetch(url + "/api")).json();
    const click = (action) => second.click('dialog [data-a="' + action + '"]');
    const warning = second.locator(".approvalWarning");
    const edit = (command) =>
      writeFileSync(
        project,
        JSON.stringify({
          name: "another-project",
          version: "2.2.0",
          scripts: { lint: command, build: "private-build" },
        }),
      );
    edit("private-lint-1");
    await click("accept");
    await warning.waitFor();
    assert.equal(
      await warning.evaluate((el) => el === document.activeElement),
      true,
    );
    assert.match(await warning.innerText(), /Added 1/);
    assert.equal(await warning.locator("li").count(), 3);
    assert.doesNotMatch(await warning.innerText(), /private-/);
    const reviewState = await currentState();
    assert.equal(reviewState.approvedScripts.id, before.id);
    assert.deepEqual(reviewState.jobs.at(-1), after);
    edit("private-lint-2");
    await click("acceptSaved");
    await second.waitForSelector(".changedAgain");
    assert.deepEqual((await currentState()).jobs.at(-1), after);
    await click("freshSnapshot");
    await second.waitForSelector("dialog [data-a=accept]");
    const fresh = (await currentState()).jobs.at(-1);
    assert.notEqual(fresh.id, after.id);
    assert.equal(fresh.comparison.baseline, before.id);
    await click("accept");
    await second.waitForSelector("dialog", { state: "hidden" });
    assert.deepEqual((await currentState()).approvedScripts.names, [
      "build",
      "lint",
    ]);
    await second.goto(url + "/#job=" + after.id);
    await click("accept");
    await warning.waitFor();
    assert.equal(
      await warning.locator('[data-a="job' + fresh.id + '"]').count(),
      1,
    );
    await click("acceptSaved");
    await second.waitForSelector("dialog", { state: "hidden" });
    await second.goto(url + "/#job=" + after.id);
    await second.waitForSelector(".savedApproval");
    const saved = await currentState();
    assert.equal(saved.approvedScripts.id, after.id);
    const original = saved.jobs.find((job) => job.id === after.id);
    assert.equal(original.approvalCheck.override, "changed");
    assert.deepEqual(original.comparison, after.comparison);
    assert.deepEqual(original.review, after.review);
    assert.doesNotMatch(
      readFileSync(join(data, "jobs.json"), "utf8"),
      /private-lint|private-build|confirmation/,
    );
    await second.close();
    await stopService();

    nextStage("reopen separate offices");
    // A different working directory must not change an explicit absolute path.
    // Give both offices real, distinct jobs so an empty or mixed result fails.
    const other = join(home, "other office");
    mkdirSync(other);
    writeFileSync(
      join(other, "package.json"),
      JSON.stringify({ name: "office-b", version: "1.0.0" }),
    );
    options.cwd = other;
    options.env.CREW_PROJECT = other;
    options.env.CREW_DATA = join(other, "records");
    const stopOther = await start();
    const page = await load();
    const separate = await run(page);
    assert.match(separate.review.result, /office-b/);
    await page.close();
    await stopOther();

    const stopOriginal = await start(
      "--project",
      join(home, "my project"),
      "--data",
      data,
    );
    await expectProject("another-project");
    const reopened = await currentState();
    assert.equal(reopened.approvedScripts.id, after.id);
    assert.deepEqual(reopened.jobs, saved.jobs);
    await stopOriginal();

    await start();
    await expectProject("office-b");
    const restored = await currentState();
    assert.deepEqual(restored.jobs, [separate]);
    assert.equal(restored.approvedScripts, undefined);
    nextStage(null);
  },
);

test(
  "A broken project can be rechecked without dispatching or leaking file contents",
  { timeout: 30000 },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "crew missing "));
    const port = String(26400 + (process.pid % 900));
    const url = "http://127.0.0.1:" + port;
    const file = join(home, "package.json");
    const child = spawn(
      process.execPath,
      ["cli.mjs", "--project", home, "--port", port],
      {
        env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    t.after(async () => {
      if (child.exitCode === null && !child.signalCode) {
        const exit = once(child, "exit");
        child.kill();
        await exit;
      }
      rmSync(home, { recursive: true, force: true, maxRetries: 3 });
    });
    await once(child.stdout, "data");
    const b = await chromium.launch();
    t.after(() => b.close());
    const p = await b.newPage({
      locale: "en-US",
      viewport: { width: 320, height: 740 },
    });
    p.setDefaultTimeout(5500);
    await p.goto(url);
    await p.click("#current [data-a=flowdaily]");
    const notice = p.locator(".snapshotSource");
    await notice.waitFor();
    assert.match(await notice.innerText(), /No package.json/);
    const later = p.locator(".scheduleLater");
    await later.locator("summary").click();
    await later.locator("input").fill("2000-01-01T10:00");
    await later.locator("button").click();
    assert.equal(
      await later.locator("input").evaluate((e) => e.validity.valid),
      false,
    );
    await later.locator("summary").click();
    const api = async () => (await fetch(url + "/api")).json();
    const retry = async (content) => {
      writeFileSync(file, content);
      await p.focus("[data-a=recheckProject]");
      await p.keyboard.press("Enter");
      await p.waitForSelector(".snapshotSource:focus");
      await p.keyboard.press("Enter");
      const snapshot = await (await fetch(url + "/snapshot")).json();
      assert.doesNotMatch(
        JSON.stringify(snapshot),
        /private-value|crew missing/,
      );
      assert.doesNotMatch(
        await p.innerText("dialog"),
        /private-value|crew missing/,
      );
      assert.deepEqual((await api()).jobs, []);
      assert(
        await p
          .locator("dialog")
          .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
      );
      return snapshot.projectIssue;
    };
    assert.equal(await retry('{"private-value":}'), "json");
    assert.match(await notice.innerText(), /Invalid JSON/);
    assert.equal(
      await retry(JSON.stringify({ scripts: { test: ["private-value"] } })),
      "fields",
    );
    assert.equal(await retry(" ".repeat(1000001)), "large");
    assert.equal(
      await retry(
        JSON.stringify({
          name: "<tag>" + "a".repeat(200),
          version: "2.0",
          scripts: { build: "private-value" },
        }),
      ),
      undefined,
    );
    assert.match(await notice.innerText(), /<tag>.*2\.0/s);
    assert.equal(await notice.locator("tag").count(), 0);
    await p.click("[data-a=rundaily]");
    await p.waitForSelector("dialog [data-a=accept]");
    const { jobs } = await api();
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].review.pass, true);
    assert.equal(jobs[0].calls, undefined);
    assert.doesNotMatch(JSON.stringify(jobs), /private-value/);
  },
);

test("Offline plan validation exits before opening a port or creating an office", (t) => {
  const home = mkdtempSync(join(tmpdir(), "crew plans "));
  t.after(() => rmSync(home, { recursive: true, force: true, maxRetries: 3 }));
  const file = join(home, "local file.json");
  const run = (...args) =>
    spawnSync(process.execPath, ["cli.mjs", "--check-plans", file, ...args], {
      timeout: 7000,
      encoding: "utf8",
      env: {
        HOME: home,
        USERPROFILE: home,
        PORT: "invalid",
        CREW_DATA: join(home, "office"),
      },
    });
  assert.equal(run().status, 1);
  const row = { id: "private-keyword", title: "private-keyword" };
  writeFileSync(file, JSON.stringify([row, row]));
  const result = run();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Item 2.*item 1/);
  assert.doesNotMatch(
    result.stderr + result.stdout,
    /private-keyword|local file/,
  );
  writeFileSync(file, "\uFEFF" + JSON.stringify([row]));
  const ok = run();
  assert.equal(ok.status, 0);
  assert.match(ok.stdout, /Enabled 1/);
  assert.doesNotMatch(ok.stderr + ok.stdout, /private-keyword|local file/);
  assert.equal(run("--open").status, 1);
  assert.equal(existsSync(join(home, "office")), false);
  assert.equal(existsSync(join(home, ".pixel-crew")), false);
});
