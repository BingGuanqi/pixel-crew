import { checkPlans, problem, matchesPlan } from "../public/plans.js";
import { reconcile } from "../lib/duties.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import {
  mkdirSync,
  readFileSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
} from "node:fs";
import { parsePlans } from "../lib/personal.mjs";
import {
  stageRows,
  orderedJobs,
  draftRoute,
  schedule,
  deskJob,
} from "../public/planning.js";

test("Reject partial or ambiguous plan imports", () => {
  const row = { id: "build", title: "Build", next: 1 };
  assert.throws(() => parsePlans([row, {}], 1000000));
  assert.throws(() => parsePlans([row, row], 1000000));
  assert.equal(parsePlans([row], 1000000)[0].overdue, true);
  assert.equal(parsePlans([{ ...row, enabled: false }], 1000000)[0].next, 0);
});
test("External plans retain their date across midnight until the grace period expires", () => {
  const midnight = new Date(2027, 0, 1).getTime();
  const previousDay = new Date(2026, 11, 31).getTime();
  const due = midnight - 7 * 60000;
  const plans = [
    { enabled: true, next: due },
    { enabled: true, next: midnight },
    { enabled: true, next: midnight + 3600000 },
    { enabled: false, next: due },
    { enabled: true, next: 0 },
  ];
  const jobs = [{ status: "queued", at: due }];
  const before = schedule(plans, jobs, midnight - 1);
  assert.equal(before.slots[0].day, previousDay);
  assert.deepEqual(
    before.slots[0].rows.map((e) => e.r),
    [plans[0]],
  );
  for (const now of [midnight, due + 900000]) {
    const cal = schedule(plans, jobs, now);
    assert.deepEqual(
      cal.slots[0].rows.map((e) => e.r),
      [plans[1], plans[2]],
    );
    assert.equal(cal.previous.day, previousDay);
    assert.deepEqual(
      cal.previous.rows.map((e) => e.r),
      [plans[0]],
    );
    assert.equal(cal.overdue.length, 0);
    assert.deepEqual(cal.ready, jobs);
    assert.equal(cal.unknown.length, 1);
  }
  const after = schedule(plans, jobs, due + 900001);
  assert.equal(after.previous.rows.length, 0);
  assert.deepEqual(
    after.overdue.map((e) => e.r),
    [plans[0]],
  );
  assert.equal(after.slots.length, 8);
});

test("Queue, employee desk and calendar agree at the due boundary", () => {
  const now = new Date(2026, 3, 3, 12).getTime();
  const job = (at, urgent = false) => ({ at, urgent, status: "queued" });
  const old = job(now - 36 * 3600000),
    first = job(now, true),
    second = job(now, true),
    later = job(now + 500, true);
  const jobs = [old, first, second, later];
  const plans = [
    { enabled: true, next: now - 900001 },
    { enabled: true, next: now + 100 },
  ];
  assert.equal(deskJob(jobs, now - 1), old);
  const plan = schedule(plans, jobs, now);
  assert.deepEqual(plan.ready, [first, second, old]);
  assert.equal(deskJob(jobs, now), first);
  assert.equal(plan.overdue[0].r, plans[0]);
  assert.deepEqual(
    plan.slots[0].rows.map((e) => e.j || e.r),
    [plans[1], later],
  );
  assert.equal(schedule([], jobs, now + 500).slots[0].rows.length, 0);
  assert.deepEqual(orderedJobs(jobs, now + 500).ready, [
    first,
    second,
    later,
    old,
  ]);
  const review = { status: "review" },
    running = { status: "running" };
  assert.equal(deskJob([review, first, running], now), running);
  assert.equal(deskJob([{ status: "review" }, review, later], now), review);
  assert.equal(deskJob([first, second], now - 1), first);
});

test("A nudge overtakes a late job at its due millisecond, exactly once", () => {
  const late = { status: "queued", at: 100 };
  const urgent = { status: "queued", at: 300, urgent: true };
  const jobs = [late, urgent];
  for (const now of [299, 300, 301]) {
    const expected = now < 300 ? [late] : [urgent, late];
    const future = now < 300 ? [urgent] : [];
    const queue = orderedJobs(jobs, now);
    const calendar = schedule([], jobs, now);
    assert.deepEqual(queue.ready, expected);
    assert.deepEqual(queue.scheduled, future);
    assert.equal(deskJob(jobs, now), expected[0]);
    assert.deepEqual(calendar.ready, expected);
    assert.deepEqual(
      calendar.slots.flatMap((slot) => slot.rows.map((entry) => entry.j)),
      future,
    );
  }
});

test("Future priorities stay scheduled and delegation is not approval", () => {
  const job = { status: "queued", at: 300, urgent: true };
  assert.deepEqual(orderedJobs([job], 200).ready, []);
  const phases = stageRows({
    department: {},
    team: [{}, {}],
    division: { part1: "work" },
    done: [0],
    busy: [1],
    status: "running",
  });
  assert.deepEqual(
    phases.map((p) => p.people[0].state),
    ["done", "busy", "wait"],
  );
});
test(
  "Empty home to local receipt, approval and isolated department dispatch",
  { timeout: 60000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "pixel-office-"));
    let stopService;
    t.after(async () => {
      // Windows holds the SQLite file open until the service exits.
      await stopService?.();
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    });
    const port = 21000 + (process.pid % 8000);
    const url = "http://127.0.0.1:" + port;
    // Run Node as the test worker on all platforms, including Windows where
    // spawning an extensionless script with a shebang is unsupported.
    const cli = join(dir, "worker.cjs");
    writeFileSync(
      cli,
      `if (require("node:path").basename(process.argv[1]) === "exec") {
 const fs=require("node:fs")
 const task=fs.readFileSync(0,"utf8")
 if(task.includes("Private assignment")) process.exit(2)
 const value=task.includes("Final wording") ? "Final answer" : task.includes("revisionRequest") ? "test output\\n<em>Added evidence</em>" : "test output"
 const keys=JSON.parse(fs.readFileSync("schema.json")).required
 fs.writeFileSync("answer.json",JSON.stringify(Object.fromEntries(keys.map(k=>[k,k==="pass"?true:value]))))
 process.exit(0)
 }`,
    );
    writeFileSync(
      join(dir, "plans.json"),
      JSON.stringify([{ id: "ci", title: "Build", time: 1000, status: "ok" }]),
    );
    const startService = async () => {
      const child = spawn(process.execPath, ["server.mjs"], {
        env: {
          HOME: dir,
          PATH: process.env.PATH,
          CREW_CLI: process.execPath,
          NODE_OPTIONS: "--import=" + pathToFileURL(cli).href,
          USERPROFILE: dir,
          CREW_DATA: dir,
          PORT: String(port),
        },
        stdio: ["ignore", "pipe", "inherit"],
      });
      stopService = async () => {
        if (child.exitCode === null && !child.signalCode) {
          const done = once(child, "exit");
          child.kill();
          await done;
        }
      };
      await once(child.stdout, "data");
    };
    await startService();
    const api = async (body) => {
      const r = await fetch(
        url + "/api",
        body
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {},
      );
      assert.equal(r.status, 200);
      return r.json();
    };
    const b = await chromium.launch();
    t.after(() => b.close());
    const p = await b.newPage({
      locale: "en-US",
      viewport: { width: 390, height: 830 },
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (a) => p.click('[data-a="' + a + '"]');
    await p.goto(url);
    await p.waitForSelector(".s3");
    assert.equal(
      await p.textContent("#current [data-a=flowdaily]").then((s) => s.trim()),
      "Create snapshot",
    );
    await p.click("#current [data-a=flowdaily]");
    await click("rundaily");
    await p.waitForSelector("[data-a=accept]");
    const s = await api();
    assert.equal(s.jobs.length, 1);
    assert.equal(s.staff.length, 9);
    assert.match(s.jobs[0].review.result, /pixel-crew/);
    assert.equal(s.jobs[0].calls, undefined);
    assert.equal(await p.locator(".callTiming").count(), 0);
    assert.equal(s.jobs[0].language, "en");
    assert.match(s.jobs[0].review.result, /^# Project snapshot/);
    // Leave the automatic preview, then review the same job by keyboard.
    const modal = p.getByRole("dialog", { name: "Job details" });
    const close = modal.getByRole("button", { name: "Close", exact: true });
    const row = p.locator('.row[data-a="job' + s.jobs[0].id + '"]');
    const active = (locator) =>
      locator.evaluate((el) => document.activeElement === el);
    const press = (key) => p.keyboard.press(key);
    const refresh = () =>
      p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await modal.waitFor();
    await press("Escape");
    await modal.waitFor({ state: "hidden" });
    await p.locator(".search input").focus();
    await press("Tab");
    assert(await active(row));
    await press("Enter");
    await close.waitFor();
    assert(await active(close));
    await press("Tab");
    assert(!(await active(close)));
    await press("Shift+Tab");
    assert(await active(close));
    assert(
      await close.evaluate(
        (el) =>
          el.matches(":focus-visible") &&
          getComputedStyle(el).outlineStyle !== "none",
      ),
    );
    const size = await close.boundingBox();
    assert(size.width >= 44 && size.height >= 44);
    const timeline = modal.locator("summary").last();
    await timeline.focus();
    await press("Space");
    await modal.evaluate((d) => (d.scrollTop = d.scrollHeight));
    assert(
      await close.evaluate((b) => {
        const rect = b.getBoundingClientRect();
        return (
          rect.top >= b.closest("dialog").getBoundingClientRect().top &&
          b.contains(
            document.elementFromPoint(
              rect.x + rect.width / 2,
              rect.y + rect.height / 2,
            ),
          )
        );
      }),
    );
    // Redraw the jobs list from another client while the timeline is open.
    await api({ action: "pause", paused: true });
    await refresh();
    await p.waitForSelector(".note");
    assert(await active(timeline));
    assert(await timeline.evaluate((el) => el.parentElement.open));
    await press("Escape");
    await p.waitForFunction(() =>
      document.activeElement?.matches(".row[data-a^=job]"),
    );
    assert(await active(row));
    await press("Enter");
    await close.waitFor();
    await press("Space");
    await modal.waitFor({ state: "hidden" });
    assert(await active(row));
    assert.equal((await api()).jobs[0].status, "review");
    await press("Enter");
    const accept = modal.locator("[data-a=accept]");
    await accept.waitFor();
    await timeline.press("Enter");
    await accept.focus();
    await api({ action: "pause", paused: false });
    await api({ action: "accept", id: s.jobs[0].id });
    await refresh();
    await accept.waitFor({ state: "detached" });
    assert(await active(close), "If approval disappears, focus a safe control");
    assert(await timeline.evaluate((el) => el.parentElement.open));
    await press("Enter");
    await modal.waitFor({ state: "hidden" });
    await p.waitForFunction(() =>
      document.activeElement?.matches(".row[data-a^=job]"),
    );
    assert(await active(row));
    assert.equal((await api()).jobs[0].status, "complete");
    const approved = await api();
    await click("language");
    await p.waitForFunction(() => document.documentElement.lang === "zh-CN");
    await p.reload();
    assert.match(await p.textContent("nav [data-a=view5]"), /员工管理/);
    assert.deepEqual((await api()).staff, approved.staff);
    assert.deepEqual((await api()).jobs, approved.jobs);
    await click("settings");
    await p.getByRole("button", { name: "关闭", exact: true }).waitFor();
    assert.deepEqual(
      await p
        .locator(".helpLinks a")
        .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
      [
        "/guide.html#zh",
        "https://github.com/BingGuanqi/pixel-crew/blob/main/docs/help.md#中文排查指南",
        "https://github.com/BingGuanqi/pixel-crew/issues/new?template=report-zh.yml",
      ],
    );
    await click("close");
    await click("language");
    await p.waitForFunction(() => document.documentElement.lang === "en-US");
    await click("view2");
    await click("filter研发工作区");
    await p.locator("#columns .row").first().click();
    await p.locator("dialog [data-a^=seen]").click();
    await p.waitForSelector("dialog", { state: "hidden" });
    assert.equal(Object.keys((await api()).seen).length, 1);
    await click("view1");
    await p.locator("#columns .row").first().click();
    await p.locator('[data-a^="audit"]').click();
    assert(await p.isChecked("#useTools"));
    await click("close");
    const team = s.staff.filter((a) => a.department === "qa");
    const order = {
      action: "add",
      at: Date.now(),
      department: "qa",
      team,
      goal: "Test",
      language: "en",
      useTools: true,
      requestId: randomUUID(),
    };
    await api(order);
    await api(order);
    let jobs;
    for (let i = 0; i < 120; i++) {
      jobs = (await api()).jobs;
      if (["review", "failed"].includes(jobs.at(-1).status)) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.equal(jobs.length, 2);
    assert.equal(jobs.at(-1).status, "review");
    assert.equal(jobs[1].calls.length, 4);
    assert.equal(jobs[1].evidence.length, 3);
    for (const receipt of jobs[1].evidence)
      assert.match(receipt.value, /^# Project snapshot/);
    await p.goto(url + "/#job=" + jobs[1].id);
    await p.click(".callTiming > summary");
    const localReplay = p.locator(".callReplay");
    const slider = localReplay.locator("input");
    await slider.waitFor();
    const elapsed = jobs[1].deliveredAt - jobs[1].startedAt;
    assert.equal(await localReplay.locator(".replayLane").count(), 3);
    assert.match(await localReplay.innerText(), /Review A/);
    assert.equal(await slider.inputValue(), "0");
    const backward = localReplay.getByRole("button", {
      name: "Previous call boundary",
    });
    const forward = localReplay.getByRole("button", {
      name: "Next call boundary",
    });
    const job = jobs[1];
    const points = [
      ...new Set([
        0,
        elapsed,
        ...job.calls.flatMap((c) => [
          c.start - job.startedAt,
          c.end - job.startedAt,
        ]),
      ]),
    ].sort((a, b) => a - b);
    assert.deepEqual(
      await localReplay.locator(".replayAlias").allTextContents(),
      ["A", "B", "C"],
    );
    const lane = localReplay.locator(".replayLane").first();
    const bar = lane.locator(".replayTrack span").last();
    await bar.hover();
    const last = job.calls.filter((c) => c.i === 0).at(-1);
    const sec = (n) => (n / 1000).toFixed(3) + " s";
    assert.equal(
      await lane.locator(".replayInfo").textContent(),
      "A2　" +
        sec(last.start - job.startedAt) +
        " – " +
        sec(last.end - job.startedAt) +
        " · " +
        sec(last.end - last.start),
    );
    assert.equal(await slider.inputValue(), "0");
    await bar.click();
    assert.equal(Number(await slider.inputValue()), last.start - job.startedAt);
    await p.mouse.move(0, 0);
    await slider.press("Home");
    assert(await backward.isDisabled());
    for (const point of points.slice(1)) {
      await forward.press("Enter");
      assert.equal(Number(await slider.inputValue()), point);
      const active = job.calls.filter(
        (c) =>
          c.start <= point + job.startedAt && point + job.startedAt < c.end,
      );
      assert.equal(
        await localReplay.locator(".isCalling").count(),
        active.length,
      );
      assert.equal(
        await localReplay.locator('[role="status"]').textContent(),
        await slider.getAttribute("aria-valuetext"),
      );
    }
    assert(await forward.isDisabled());
    await backward.press("Space");
    assert.equal(Number(await slider.inputValue()), points.at(-2));
    await slider.press("End");
    assert.equal(Number(await slider.inputValue()), elapsed);
    assert.match(await localReplay.innerText(), /Delivered/);
    await localReplay.locator(".replayPlay").press("Enter");
    await p.waitForFunction(
      () =>
        document.querySelector(".replayScrub")?.valueAsNumber <
        Number(document.querySelector(".replayScrub")?.max),
    );
    await localReplay.locator(".replayPlay").press("Enter");
    const leadStarts = jobs[1].calls
      .filter((c) => c.i === 0)
      .map((c) => c.start - jobs[1].startedAt);
    await slider.press("End");
    for (const start of leadStarts) {
      await localReplay.locator(".replayLane").first().press("Enter");
      assert.equal(Number(await slider.inputValue()), start);
    }
    const longest = jobs[1].calls.toSorted(
      (a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start,
    )[0];
    await localReplay.locator('[data-replay="longest"]').click();
    assert.equal(
      Number(await slider.inputValue()),
      longest.start - jobs[1].startedAt,
    );
    const md = p.locator(".shareMarkdown");
    await p.locator(".shareMarkdown > summary").press("Enter");
    await md.locator("tbody tr").first().waitFor();
    assert.equal(await md.locator("tbody tr").count(), 4);
    const source = md.locator("textarea");
    const raw = await source.inputValue();
    assert.match(raw, /4 model calls/);
    assert.doesNotMatch(raw, /Review A|Review B|Codex|https?:/i);
    // Exercise the denied clipboard path without changing a real clipboard.
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: undefined,
        configurable: true,
      }),
    );
    await md.locator("button").press("Enter");
    await md.getByText(/Clipboard unavailable/).waitFor();
    assert(
      await source.evaluate(
        (el) =>
          el === document.activeElement &&
          el.selectionStart === 0 &&
          el.selectionEnd === el.value.length,
      ),
    );
    assert.equal(await source.inputValue(), raw);
    assert.equal(
      Number(await slider.inputValue()),
      longest.start - jobs[1].startedAt,
    );
    await p.locator(".shareMarkdown > summary").press("Enter");
    await p.click(".shareMotion summary");
    await p.locator(".shareMotion img[src]").evaluate((el) => el.decode());
    const saving = p.waitForEvent("download");
    await p.click(".shareMotion a");
    const svgFile = await saving;
    assert.equal(svgFile.suggestedFilename(), "pixel-crew-replay.svg");
    const svg = readFileSync(await svgFile.path(), "utf8");
    assert.doesNotMatch(svg, /Review A|Review B|Codex|<script|href=|url\(/i);
    assert.match(svg, /prefers-reduced-motion:no-preference/);
    const anonymized = await p.evaluate(async (job) => {
      const { timing, timingSVG } = await import("./timing.js");
      job.goal = job.id = job.review.result = "hidden";
      for (const employee of job.team) {
        employee.name = "hidden";
        employee.avatar = 0;
      }
      for (const call of job.calls) {
        call.model = call.channel = "hidden";
      }
      return timingSVG(timing(job), true);
    }, jobs[1]);
    assert.equal(svg === anonymized, true);
    await p.click(".shareTiming summary");
    const preview = p.locator(".shareTiming canvas[aria-label]");
    await preview.waitFor();
    assert.match(await preview.getAttribute("aria-label"), /Model calls 4/);
    const png = await preview.evaluate((el) => el.toDataURL().split(",")[1]);
    const download = p.waitForEvent("download");
    await click("saveTiming");
    const file = await download;
    assert.equal(file.suggestedFilename(), "pixel-crew-timeline.png");
    assert.equal(readFileSync(await file.path()).toString("base64"), png);
    assert.ok(
      await p
        .locator("dialog")
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    );
    const samePixels = await preview.evaluate(async (canvas, job) => {
      const { timing, drawTiming } = await import("./timing.js");
      const before = canvas.toDataURL();
      job.id = job.goal = job.review.result = "private";
      for (const a of job.team) {
        a.name = "private";
        a.avatar = 7;
      }
      for (const c of job.calls) c.channel = c.model = "private";
      drawTiming(canvas, timing(job), true);
      return before === canvas.toDataURL();
    }, jobs[1]);
    assert.ok(samePixels);
    const receipts = p
      .locator("dialog details")
      .filter({ hasText: "Tool receipts" });
    await receipts.locator("summary").first().click();
    assert.match(await receipts.innerText(), /Review A/);
    assert.match(await receipts.innerText(), /Review B/);
    assert.equal(
      await receipts.locator("pre").first().textContent(),
      jobs[1].evidence[0].value,
    );
    assert.equal(jobs[1].review.pass, true);
    await click("close");
    await click("new");
    await click("start-handover");
    assert.equal(await p.inputValue("#dept"), "dev");
    assert.match(await p.innerText("#estimate"), /3.*2/);
    assert.equal(await p.isChecked("#useTools"), true);
    await p.selectOption("#strategy", "solo");
    assert.equal(await p.isChecked("#useTools"), false);
    assert.match(await p.innerText("#estimate"), /1$/);
    await click("close");
    assert.equal((await api()).jobs.length, 2);
    await click("new");
    await click("start-onboarding");
    assert.equal(await p.inputValue("#dept"), "qa");
    assert.match(await p.inputValue("#dispatch textarea"), /two-line/);
    assert.equal(await p.locator("#picks input:checked").count(), 2);
    assert.match(await p.innerText("#estimate"), /4.*3/);
    assert.equal(await p.locator(".routeCard").count(), 1);
    await p.locator(".routeCard summary").press("Enter");
    const routePeople = p.locator(".routePerson");
    assert.equal(await routePeople.count(), 3);
    assert.match(
      await routePeople.first().innerText(),
      /package.json.*Review A.*Review B/,
    );
    assert.doesNotMatch(await routePeople.nth(1).innerText(), /Review B/);
    assert.match(await routePeople.nth(1).innerText(), /crew-audit/);
    await p.uncheck("#useTools");
    assert.match(await routePeople.first().innerText(), /No tool receipts/);
    assert.doesNotMatch(await routePeople.first().innerText(), /crew-audit/);
    await p.check("#useTools");
    await p.locator("#picks input").last().uncheck();
    assert.equal(await routePeople.count(), 2);
    assert.match(await p.innerText("#estimate"), /3.*2/);
    await p.locator("#picks input").last().check();
    assert.equal((await api()).jobs.length, 2);
    await p.fill("#dispatch textarea", "Use this edited goal");
    await p.click("#dispatch .primary");
    await p.waitForSelector("[data-a=accept]");
    const submitted = (await api()).jobs.at(-1);
    assert.equal(submitted.goal, "Use this edited goal");
    assert.equal(submitted.calls.length, 4);
    assert.deepEqual(
      submitted.evidence.map((r) => r.tool),
      ["project", "project", "project"],
    );
    assert.equal(await p.locator(".revisionDiff").count(), 0);
    await click("revise");
    await p.fill("#revision textarea", "Add evidence");
    await p.click("#revision .primary");
    await p.waitForSelector(".revisionDiff summary");
    const revised = (await api()).jobs.at(-1);
    assert.equal(revised.parent, submitted.id);
    assert.equal(revised.calls.length, 4);
    await p.locator(".revisionDiff summary").press("Enter");
    assert.equal(await p.textContent(".diffRows .context code"), "test output");
    assert.equal(
      await p.textContent(".diffRows .added code"),
      "<em>Added evidence</em>",
    );
    assert.equal(await p.locator(".diffRows em").count(), 0);
    assert.equal(await p.locator(".diffRows .removed").count(), 0);
    await p.locator('dialog [data-a="job' + submitted.id + '"]').click();
    assert.equal(await p.locator(".revisionDiff").count(), 0);
    await p.locator('dialog [data-a="job' + revised.id + '"]').click();
    await click("revise");
    await p.fill("#revision textarea", "Final wording <em>only</em>");
    await p.click("#revision .primary");
    await p.waitForSelector(".revisionBase");
    const final = (await api()).jobs.at(-1);
    const openVersion = async (id) => {
      await p.locator('dialog [data-a="job' + id + '"]').click();
      assert.equal(new URL(p.url()).hash, "#job=" + id);
    };
    await openVersion(submitted.id);
    await openVersion(final.id);
    await p.reload();
    await p.waitForSelector('dialog[data-job="' + final.id + '"]');
    const history = p.locator(".revisionHistory");
    assert.match(await history.locator("[aria-current]").innerText(), /V3/);
    await history.locator("summary").click();
    assert.deepEqual(await history.locator("li span").allTextContents(), [
      "Add evidence",
      "Final wording <em>only</em>",
    ]);
    assert.equal(await history.locator("em").count(), 0);
    await p.locator("[data-a=switchBase]").press("Enter");
    assert.equal(await p.innerText(".revisionBase strong"), "V1 → V3");
    assert.equal(await p.innerText(".diffRows .removed code"), "test output");
    await click("switchBase");
    assert.equal(await p.innerText(".revisionBase strong"), "V2 → V3");
    assert.equal(await p.locator(".diffRows .removed").count(), 2);
    assert.equal(await history.locator("li").first().isVisible(), true);
    await click("accept");
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.waitForFunction(() => !location.hash.startsWith("#job="));
    await p.goto(url + "/#job=" + submitted.id);
    await p.waitForSelector(".revisionHistory");
    // Navigate before the queued close event runs.
    await p.evaluate((id) => {
      document.querySelector("dialog").close();
      location.hash = "#job=" + id;
    }, revised.id);
    await p.waitForSelector('dialog[data-job="' + revised.id + '"][open]');
    assert.equal(new URL(p.url()).hash, "#job=" + revised.id);
    await openVersion(final.id);
    assert.equal(await p.locator("[data-a=accept]").count(), 0);
    const stored = (await api()).jobs;
    assert.equal(stored.find((j) => j.id === submitted.id).status, "returned");
    assert.equal(stored.find((j) => j.id === revised.id).status, "returned");
    assert.equal(stored.at(-1).status, "complete");
    assert.deepEqual(stored.at(-1).calls, final.calls);

    // Approval must not overwrite either request or create a second decision
    // when the same delivery is opened again after a service restart.
    const rounds = stored.slice(-3);
    const decisions = rounds.flatMap((j) =>
      j.events.filter(
        (e) =>
          e.i === 5 &&
          (e.msg.startsWith("退回修改：") || e.msg === "总经理已验收"),
      ),
    );
    assert.deepEqual(
      decisions.map((e) => e.msg),
      [
        "退回修改：Add evidence",
        "退回修改：Final wording <em>only</em>",
        "总经理已验收",
      ],
    );
    assert.ok(decisions.every((e) => Number.isFinite(e.time)));
    assert.ok(decisions[0].time <= decisions[1].time);
    assert.ok(decisions[1].time <= rounds[2].acceptedAt);
    assert.ok(rounds[2].acceptedAt <= decisions[2].time);
    await p.goto("about:blank");
    await stopService();
    await startService();
    await p.goto(url + "/#job=" + final.id);
    await p.waitForSelector(".revisionHistory");
    assert.deepEqual((await api()).jobs.slice(-3), rounds);
    await history.locator("summary").click();
    assert.deepEqual(await history.locator("li span").allTextContents(), [
      "Add evidence",
      "Final wording <em>only</em>",
    ]);
    assert.equal(await p.locator("[data-a=accept]").count(), 0);
    await openVersion(submitted.id);
    await p.locator('details[data-section="events"] summary').click();
    assert.match(
      await p.innerText('details[data-section="events"]'),
      /Manager requested changes · Add evidence/,
    );
    await openVersion(final.id);
    await history.locator("summary").click();
    assert.deepEqual(
      await history
        .locator("time")
        .evaluateAll((nodes) => nodes.map((node) => Date.parse(node.dateTime))),
      [decisions[0].time, decisions[1].time, rounds[2].acceptedAt],
    );
    assert.equal(await history.locator(".approvalRecord").count(), 1);
    assert.deepEqual((await api()).jobs.slice(-3), rounds);
    await click("close");
    const solo = s.staff.find((a) => a.id === "review-b");
    const failJob = async (fields) => {
      const next = (
        await api({
          action: "add",
          at: Date.now(),
          language: "en",
          goal: "Private assignment",
          requestId: randomUUID(),
          ...fields,
        })
      ).jobs.at(-1);
      await p.goto(url + "/#job=" + next.id);
      await p.waitForSelector("[data-a=retry]");
      return next;
    };
    const route = { provider: "codex", model: "test-route" };
    const failed = await failJob({
      team: [{ ...solo, route }],
      useTools: true,
    });
    const checkLinks = async () => {
      assert.deepEqual(
        await p
          .locator(".helpLinks a")
          .evaluateAll((links) => links.map((a) => [a.href, a.rel])),
        [
          [url + "/guide.html#en", "noreferrer noopener"],
          [
            "https://github.com/BingGuanqi/pixel-crew/blob/main/docs/help.md",
            "noreferrer noopener",
          ],
          [
            "https://github.com/BingGuanqi/pixel-crew/issues/new?template=report.yml",
            "noreferrer noopener",
          ],
        ],
      );
    };
    await checkLinks();
    assert.match(await p.innerText(".failureHelp"), /Test the model/);
    assert.equal(
      await p.locator("dialog").evaluate((d) => d.scrollWidth <= d.clientWidth),
      true,
    );
    assert.match(await p.innerText(".failureHelp"), /failed with exit code 2/);
    await click("retry");
    assert.equal(await p.inputValue("#strategy"), "solo");
    assert.equal(await p.inputValue("#picks select"), solo.id);
    assert.match(await p.innerText(".jobModelBadge"), /This job only/);
    assert.match(await p.innerText(".routeCard"), /test-route/);
    assert.equal(await p.isChecked("#useTools"), true);
    assert.equal((await api()).jobs.at(-1).id, failed.id);
    await p.fill("#dispatch textarea", "Retry with a different goal");
    await p.click("#dispatch .primary");
    await p.waitForSelector("[data-a=accept]");
    const retried = (await api()).jobs.at(-1);
    assert.match(await p.innerText("dialog"), /No independent review yet/);
    assert.equal(retried.team.length, 1);
    assert.equal(retried.team[0].id, solo.id);
    assert.deepEqual(retried.team[0].route, route);
    assert.equal(retried.calls.length, 1);
    assert.equal(retried.evidence.length, 1);
    await click("close");
    const subset = team.filter((a) => a.id !== "staff-5");
    await failJob({ department: "qa", team: subset, useTools: false });
    await click("retry");
    assert.equal(await p.inputValue("#dept"), "qa");
    assert.equal(await p.locator("#picks input:checked").count(), 1);
    assert.equal(await p.inputValue("#picks input:checked"), solo.id);
    assert.equal(await p.isChecked("#useTools"), false);
    await click("close");
    const five = s.staff.slice(0, 5).reverse();
    await failJob({ team: five, useTools: false });
    await click("retry");
    assert.deepEqual(
      await p
        .locator("#picks select")
        .evaluateAll((nodes) => nodes.map((n) => n.value)),
      five.map((a) => a.id),
    );
    await click("close");
    await click("settings");
    await checkLinks();
    await click("close");
    assert.deepEqual(errors, []);
  },
);
test("Reopening never substitutes a different lead, owner or employee", () => {
  const lead = { id: "lead", revision: 1, department: "d" };
  const member = { id: "b", revision: 1, department: "d" };
  const state = {
    staff: [lead, member],
    departments: [{ id: "d", lead: "lead" }],
    owners: { plan: "b" },
  };
  const job = {
    team: [lead, member],
    department: { id: "d" },
    sourceId: "plan",
    useTools: true,
  };
  const sources = [{ id: "plan" }];
  assert.equal(draftRoute(job, state, sources).sourceId, "plan");
  assert.equal(draftRoute(job, state, []), null);
  assert.equal(draftRoute(job, { ...state, staff: [lead] }, sources), null);
  assert.equal(
    draftRoute(
      job,
      { ...state, departments: [{ id: "d", lead: "b" }] },
      sources,
    ),
    null,
  );
  assert.equal(
    draftRoute(
      { ...job, team: [member], department: undefined },
      { ...state, owners: { plan: "lead" } },
      sources,
    ),
    null,
  );
  assert.equal(
    draftRoute(
      job,
      { ...state, staff: [lead, { ...member, revision: 2 }] },
      sources,
    ).changed,
    true,
  );
});

async function queueOffice(t) {
  const dir = mkdtempSync(join(tmpdir(), "crew receipt "));
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const url = "http://127.0.0.1:" + port;
  let child;
  async function start() {
    child = spawn(process.execPath, ["server.mjs"], {
      env: {
        HOME: dir,
        USERPROFILE: dir,
        PATH: process.env.PATH,
        CREW_DATA: dir,
        PORT: String(port),
        CREW_CLI: process.execPath,
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await once(child.stdout, "data", { signal: AbortSignal.timeout(10000) });
  }
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode) return;
    const done = once(child, "exit");
    child.kill();
    await done;
  }
  const browser = await chromium.launch();
  t.after(async () => {
    await browser.close();
    await stop();
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  await start();
  async function api(body) {
    const r = await fetch(
      url + "/api",
      body
        ? {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          }
        : {},
    );
    assert.equal(r.status, 200);
    return r.json();
  }
  return { dir, url, start, stop, browser, api };
}

test(
  "A paused office preserves queue order on restart and nudges the displayed job",
  { timeout: 40000 },
  async (t) => {
    const { url, start, stop, browser, api } = await queueOffice(t);
    const state = await api({ action: "pause", paused: true });
    const { id, revision } = state.staff[0];
    const due = Date.now() - 36 * 3600000,
      future = Date.now() + 3600000;
    for (const [goal, at] of [
      ["First", due],
      ["Second", due],
      ["Future", future],
    ]) {
      await api({ action: "add", team: [{ id, revision }], goal, at });
    }
    const [first, second, later] = (await api()).jobs;
    await api({ action: "nudge", id: later.id, owner: id });
    await stop();
    await start();
    const p = await browser.newPage({
      locale: "en-US",
      viewport: { width: 390, height: 800 },
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (a) =>
      p
        .locator('[data-a="' + a + '"]:visible')
        .first()
        .click();
    await p.goto(url);
    await p.waitForSelector("#current [data-a=job" + first.id + "]");
    await click("view1");
    assert.equal(await p.locator(".week .localBar").count(), 1);
    await click("readyQueue");
    const rows = p.locator("#columns .row");
    assert.deepEqual(await rows.locator("strong").allTextContents(), [
      "First",
      "Second",
    ]);
    await p.fill(".search input", "Second");
    assert.equal(await p.innerText(".queueRank"), "#2");
    await rows.first().click();
    assert.match(await p.innerText("dialog .timing"), /Position 2/);
    await p.keyboard.press("Escape");
    await click("view0");
    await click("person" + id);
    assert.equal(
      await p.locator(".pcGoal").getAttribute("data-a"),
      "job" + first.id,
    );
    await click("whip");
    await p.waitForSelector('#pcHint:text("Nudged")');
    const checked = await api();
    assert(checked.paused);
    assert.deepEqual(
      checked.jobs.filter((j) => j.urgent).map((j) => j.id),
      [first.id, later.id],
    );
    assert(checked.jobs.every((j) => j.status === "queued"));
    for (const job of [first, second, later])
      await api({ action: "cancel", id: job.id });
    // Resume two model-free jobs in the opposite order from their submission.
    for (const at of [due + 1, due])
      await api({ action: "add", goal: "Snapshot", workflow: "daily", at });
    const result = await api({ action: "pause", paused: false });
    assert.equal(result.jobs.at(-1).status, "running");
    assert.equal(result.jobs.at(-2).status, "queued");
    await p.waitForFunction(async () =>
      (await (await fetch("/api")).json()).jobs
        .slice(-2)
        .every((j) => j.status === "review"),
    );
    const [last, earliest] = (await api()).jobs.slice(-2);
    assert(earliest.finishedAt <= last.startedAt);
    assert.deepEqual(errors, []);
  },
);

test(
  "Lost dispatch receipts survive reload and never open the newest unrelated job",
  { timeout: 40000 },
  async (t) => {
    const { url, browser, api, stop, start } = await queueOffice(t);
    await api({ action: "pause", paused: true });
    const p = await browser.newPage({
      locale: "en-US",
      viewport: { width: 320, height: 700 },
    });
    p.setDefaultTimeout(8000);
    const posted = [],
      errors = [];
    p.on("dialog", async (d) => {
      errors.push(d.message());
      await d.dismiss();
    });
    p.on("pageerror", (e) => errors.push(e.message));
    const pending = () =>
      p.evaluate(() => sessionStorage.getItem("pixel-crew.pendingDispatch"));
    const send = async () => {
      await p.click("#new");
      await p.click("dialog [data-a=flowdaily]");
      await p.click("[data-a=rundaily]");
    };
    const snapshot = {
      action: "add",
      workflow: "daily",
      goal: "Snapshot",
      at: Date.now(),
    };
    await p.route("**/api", async (r) => {
      if (r.request().method() !== "POST") return r.continue();
      const body = r.request().postDataJSON();
      posted.push(body);
      if (posted.length === 1) {
        const res = await r.fetch();
        assert.equal(res.status(), 200);
        await api({ ...snapshot, requestId: randomUUID() });
        return r.abort();
      }
      if (posted.length === 2) return r.abort();
      if (posted.length === 4) return r.fulfill({ json: await api() });
      return r.continue();
    });
    await p.goto(url);
    await p.waitForSelector("#tools button");
    await send();
    await p.waitForSelector("dialog .dispatchNotice.found");
    const [original, other] = (await api()).jobs;
    assert.equal(original.requestId, posted[0].requestId);
    assert.equal(await pending(), original.requestId);
    assert.equal(await p.isVisible("[data-a=rundaily]"), false);
    await stop();
    await start();
    await p.reload();
    const notice = p.locator("#dispatchRecovery.found");
    await notice.waitFor();
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth),
      320,
    );
    assert.equal((await api()).jobs.length, 2);
    assert.equal(posted.length, 1);
    await notice.getByRole("button", { name: "Open original" }).press("Enter");
    await p.waitForURL("**/#job=" + original.id);
    assert.notEqual(original.id, other.id);
    assert.equal(await pending(), null);
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog", { state: "hidden" });
    // A failure before the office receives the POST is safe to retry in place.
    await send();
    await p.getByText(/Retrying this form/).waitFor();
    assert.equal(posted.length, 2);
    await p.click("dialog [data-a=lookupDispatch]");
    assert.equal(posted.length, 2);
    await p.click("[data-a=rundaily]");
    await p.waitForURL("**/#job=*");
    assert.deepEqual(posted[1], posted[2]);
    const last = (await api()).jobs;
    assert.equal(last.length, 3);
    assert(p.url().endsWith(last[2].id));
    assert.equal(await pending(), null);
    await p.keyboard.press("Escape");
    await p.waitForSelector("dialog", { state: "hidden" });
    // An OK response without this request ID is not a receipt.
    await send();
    await p.getByText(/Retrying this form/).waitFor();
    assert.equal(await pending(), posted[3].requestId);
    assert(!p.url().includes("#job="));
    await p.reload();
    await p.waitForSelector("#dispatchRecovery:not([hidden])");
    await send();
    assert.equal(posted.length, 4);
    await p.click("dialog [data-a=dismissDispatch]");
    assert.equal(await pending(), null);
    assert.equal((await api()).jobs.length, 3);
    assert.deepEqual(errors, []);
  },
);

test(
  "After approval, preview the actual QA roster and opt in again for an extra teammate",
  { timeout: 40000 },
  async (t) => {
    const { browser, api, url } = await queueOffice(t);
    const p = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 320, height: 720 },
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await p.click("#current [data-a=flowdaily]");
    await p.click("[data-a=rundaily]");
    await p.waitForSelector("[data-a=accept]");
    assert.equal(await p.locator(".teamChoice").count(), 0);
    await p.click("[data-a=accept]");
    const card = p.locator(".teamChoice");
    await card.waitFor();
    const before = await api();
    const posts = [];
    p.on("request", (r) => {
      if (r.method() === "POST") posts.push(r.postDataJSON().action);
    });
    assert.deepEqual(await card.locator(".choicePerson").allTextContents(), [
      "质量主管",
      "代码审查 A",
      "代码审查 B",
    ]);
    assert.match(await card.innerText(), /4.*3/);
    assert.match(await card.innerText(), /package.json/);
    await card.press("Enter");
    assert.equal(await p.inputValue("#strategy"), "department");
    assert.equal(await p.inputValue("#dept"), "qa");
    assert.equal(await p.isChecked("#useTools"), true);
    assert.equal(await p.locator("#picks input:checked").count(), 2);
    assert.match(await p.innerText("#estimate"), /4.*3/);
    await p.locator("#reviewInputs").press("Enter");
    assert.ok(await p.locator("#estimate:focus").count());
    assert.equal(
      await p.locator(".routeCard details[open] .routePerson").count(),
      3,
    );
    assert.match(
      await p.locator(".routePerson").first().innerText(),
      /package.json/,
    );
    assert.deepEqual(posts, []);
    assert(
      await p
        .locator("dialog")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
    await p.keyboard.press("Escape");
    await p.waitForSelector(".teamChoice:focus");
    assert.deepEqual((await api()).jobs, before.jobs);
    const initial = before.staff.find((a) => a.id === "review-b");
    const name = "新任主管 <B>";
    await api({
      action: "saveStaff",
      id: initial.id,
      revision: initial.revision,
      employee: { ...initial, name },
    });
    await api({ action: "lead", id: initial.id, department: "qa" });
    const updated = await api({
      action: "saveStaff",
      employee: { ...initial, name: "审查 C" },
    });
    const extra = updated.staff.find((a) => a.name === "审查 C");
    await p.reload();
    await card.waitFor();
    assert.equal(
      await card.locator(".choicePerson").first().textContent(),
      name,
    );
    assert.equal(await card.locator(".choicePerson").count(), 3);
    assert.doesNotMatch(await card.innerText(), /审查 C/);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await card.click();
    assert.match(await p.innerText("#picks b"), /新任主管 <B>/);
    assert(await p.isChecked("#useTools"));
    await p.check('#picks input[value="' + extra.id + '"]');
    assert.equal(await p.isChecked("#useTools"), false);
    assert.match(await p.innerText("#reviewInputs"), /5.*4/);
    assert.match(await p.innerText("#estimate"), /5.*4/);
    await p.keyboard.press("Escape");
    await p.waitForSelector(".teamChoice:focus");
    const lead = updated.staff.find((a) => a.id === initial.id);
    await api({
      action: "saveStaff",
      id: lead.id,
      revision: lead.revision,
      employee: { ...lead, tools: [] },
    });
    await p.reload();
    await p.waitForSelector("#columns .briefCard");
    assert.equal(await card.count(), 0);
    await p.click("#new");
    assert(await p.isDisabled("[data-a=start-onboarding]"));
    assert.deepEqual(posts, []);
    assert.deepEqual(errors, []);
  },
);

test("Plan checks explain malformed rows without echoing scheduler data", () => {
  const row = { id: "private-keyword", title: "private-keyword" };
  for (const [patch, kind, field] of [
    [null, "row"],
    [[], "row"],
    [{ id: " " }, "required", "id"],
    [{ ...row, title: 1 }, "required", "title"],
    [{ ...row, summary: null }, "string", "summary"],
    [{ ...row, status: true }, "string", "status"],
    [{ ...row, enabled: "false" }, "boolean", "enabled"],
    [{ ...row, inProgress: 1 }, "boolean", "inProgress"],
    [{ ...row, next: -1 }, "time", "next"],
    [{ ...row, time: 1.5 }, "time", "time"],
    [{ ...row, time: 8.64e15 }, "time", "time"],
    [{ ...row, next: "private-keyword" }, "time", "next"],
  ]) {
    const rows = [{ id: "ok", title: "Ok" }, patch];
    const { issue } = checkPlans(JSON.stringify(rows));
    assert.equal(issue.kind, kind);
    assert.equal(issue.item, 2);
    assert.equal(issue.field, field);
    for (const en of [true, false])
      assert.doesNotMatch(problem(issue, en), /private-keyword/);
    assert.throws(() => parsePlans(rows, 0));
  }
  assert.deepEqual(checkPlans("[private-keyword").issue, { kind: "json" });
  assert.deepEqual(checkPlans("{}").issue, { kind: "array" });
  assert.deepEqual(checkPlans("[]".padEnd(1000001)).issue, { kind: "large" });
  assert.deepEqual(checkPlans("\uFEFF[]".padEnd(1000001)).rows, []);
});

test("Corrected plans update employee receipts without a second dispatch", async () => {
  const agent = { id: "staff-0", revision: 1, tools: [] };
  const row = { id: "repeat", title: "Scheduled", time: 1000 };
  const id = parsePlans([row], 2000)[0].id;
  const state = {
    owners: { [id]: agent.id },
    staff: [agent],
    receipts: {},
    follow: { [id]: { owner: agent.id, revision: 1, after: 0 } },
  };
  const events = [];
  const run = async (fields = {}) => {
    const items = parsePlans([{ ...row, ...fields }], 2000);
    await reconcile(
      state,
      { items, time: 2000 },
      () => {},
      (a, r) => events.push(r.time),
    );
    return items[0];
  };
  await run();
  const first = state.receipts[id];
  state.paused = true;
  const change = { title: "Updated", summary: "Fixed", next: 6000 };
  assert.equal(matchesPlan(await run(change), first), false);
  state.paused = false;
  assert.equal(matchesPlan(await run(change), state.receipts[id]), true);
  const second = state.receipts[id];
  assert.equal(second.results[0].value.schedule, "Fixed");
  await run(change);
  assert.equal(state.receipts[id], second);
  await run({ time: 1100, enabled: false });
  await run({ time: 1100, inProgress: true });
  assert.deepEqual(events, [1000]);
  await run({ time: 1100 });
  assert.deepEqual(events, [1000, 1100]);
});

test(
  "Plans distinguish missing, empty and rejected feeds and check files without import",
  { timeout: 45000 },
  async (t) => {
    const { dir, url, api, browser } = await queueOffice(t);
    const file = join(dir, "plans.json");
    const snapshot = async () => (await fetch(url + "/snapshot")).json();
    await api({ action: "refresh" });
    const missing = await snapshot();
    assert.equal(missing.plansIssue.kind, "missing");
    assert.equal(missing.lastSuccess["plans.json"], undefined);
    const page = await browser.newPage({
      locale: "en-US",
      viewport: { width: 320, height: 800 },
    });
    page.setDefaultTimeout(9000);
    const posts = [];
    page.on("request", (r) => {
      if (r.method() === "POST" || r.url().includes("private-keyword"))
        posts.push(r.method());
    });
    const source = page.locator(".planSource");
    await page.goto(url + "/#calendar");
    await source.filter({ hasText: "not connected" }).waitFor();
    const row = { id: "private-keyword", title: "private-keyword" };
    const bad = JSON.stringify([row, row]);
    await page.click('[data-a="planCheck"]');
    const select = async (text) => {
      const chosen = page.waitForEvent("filechooser");
      await page.click('[data-a="selectPlan"]');
      await (
        await chosen
      ).setFiles({
        name: "file.json",
        mimeType: "application/json",
        buffer: Buffer.from(text),
      });
    };
    await select(bad);
    await page.locator("#planResult.bad").waitFor();
    assert.match(await page.innerText("#planResult"), /Item 2.*item 1/);
    await select(
      JSON.stringify([row, { id: "other", title: "Disabled", enabled: false }]),
    );
    await page.locator("#planResult.ok").waitFor();
    assert.match(
      await page.innerText("#planResult"),
      /not imported.*Enabled 1.*Paused 1/,
    );
    assert.doesNotMatch(await page.innerText("dialog"), /private-keyword/);
    assert.deepEqual(posts, []);
    assert.equal((await snapshot()).plansIssue.kind, "missing");
    assert.deepEqual((await api()).owners, {});
    await page.keyboard.press("Escape");
    const refresh = async (text, label) => {
      writeFileSync(file, text);
      await source.locator('[data-a="refresh"]').click();
      await source.filter({ hasText: label }).waitFor();
      return snapshot();
    };
    const empty = await refresh("[]", "empty array");
    const rejected = await refresh(bad, "Import rejected");
    assert.deepEqual(rejected.plansIssue, {
      kind: "duplicate",
      item: 2,
      first: 1,
    });
    assert.equal(
      rejected.lastSuccess["plans.json"],
      empty.lastSuccess["plans.json"],
    );
    assert.doesNotMatch(JSON.stringify(rejected), /private-keyword/);
    assert.deepEqual((await api()).owners, {});
    const ready = await refresh(JSON.stringify([row]), "Enabled 1");
    assert.equal(ready.plansIssue, undefined);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      320,
    );
    const state = await api();
    assert.equal(Object.keys(state.owners).length, 1);
    assert.deepEqual(state.jobs, []);
  },
);

test("A broken plan feed preserves the last successful receipt without exposing stale work", async (t) => {
  const { dir, url, api, browser } = await queueOffice(t);
  const file = join(dir, "plans.json");
  const row = {
    id: "recurring",
    title: "Build",
    time: 1000,
    summary: "Earlier",
  };
  const replace = (rows) => writeFileSync(file, JSON.stringify(rows));
  const refresh = async () => {
    const state = await api({ action: "refresh" });
    const snapshot = await (await fetch(url + "/snapshot")).json();
    const plans = snapshot.items.filter((r) => r.source === "plans.json");
    return { state, snapshot, plans };
  };
  replace([row]);
  const first = await refresh();
  const { id } = first.plans[0];
  const previous = first.snapshot.lastSuccess["plans.json"];
  assert.ok(previous > 0);
  assert.equal(first.state.receipts[id].checked, true);
  const page = await browser.newPage({ locale: "en-US" });
  page.setDefaultTimeout(8500);
  const status = page.locator(".planSource");
  const unavailable = async (kind, notice) => {
    const { state, snapshot, plans } = await refresh();
    assert.equal(snapshot.plansIssue.kind, kind);
    assert.equal(snapshot.lastSuccess["plans.json"], previous);
    // Keep historical evidence and ownership. Old rows must not be eligible
    // for dispatch, and a partial batch must not create new assignments.
    assert.deepEqual(plans, []);
    assert.deepEqual(state.owners, first.state.owners);
    assert.deepEqual(state.receipts, first.state.receipts);
    assert.deepEqual(state.jobs, []);
    await page.goto(url + "/#calendar");
    await status.filter({ hasText: notice }).waitFor();
    assert.equal(await page.locator(".search").count(), 0);
  };
  const update = { ...row, title: "Corrected build", summary: "Corrected" };
  replace([update, { id: "new", title: "Extra" }, row]);
  await unavailable("duplicate", "Duplicate id");
  rmSync(file);
  await unavailable("missing", "not connected");
  // A directory is unreadable as a file even under elevated test accounts.
  mkdirSync(file);
  await unavailable("unreadable", "Cannot read");
  rmSync(file, { recursive: true });
  replace([update]);
  const recovered = await refresh();
  assert.equal(recovered.snapshot.plansIssue, undefined);
  assert.ok(recovered.snapshot.lastSuccess["plans.json"] > previous);
  assert.deepEqual(
    recovered.plans.map((r) => r.id),
    [id],
  );
  assert.deepEqual(recovered.state.owners, first.state.owners);
  assert.deepEqual(recovered.state.jobs, []);
  assert.equal(
    matchesPlan(recovered.plans[0], recovered.state.receipts[id]),
    true,
  );
  assert.equal(
    recovered.state.receipts[id].results[0].value.schedule,
    "Corrected",
  );
  await page.reload();
  await status.filter({ hasText: "Enabled 1" }).waitFor();
  await page.getByText(update.title, { exact: true }).first().waitFor();
});
