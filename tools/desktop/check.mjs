import { createServer } from "node:http";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { checkDocs } from "./docs.mjs";
import {
  cpSync,
  existsSync,
  copyFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright";

async function checkToolkit(browser, dir) {
  const start = pathToFileURL(join(dir, "START-HERE.html")).href;
  for (const lang of ["zh", "en"]) {
    const page = await browser.newPage({
      offline: true,
      locale: lang === "zh" ? "en-US" : "zh-CN",
      viewport: { width: lang === "zh" ? 320 : 1120, height: 820 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      // The animation preview renders its SVG from memory.
      if (r.resourceType() === "image" && r.url().startsWith("blob:null/"))
        return;
      if (!r.url().startsWith("file:")) errors.push(r.url());
    });
    await page.goto(start + "#" + lang);
    assert(
      await page.evaluate(() =>
        [...document.images].every((img) => img.naturalWidth > 0),
      ),
    );
    for (const [name, control] of Object.entries({
      review: "#launch",
      sessions: ".seat.empty",
      trace: "#makeKit",
      issue: "#target",
      replay: "#compare",
      compare: "#useProject",
      actions: "#go",
    })) {
      await page.click("main:visible [data-tool=" + name + "]");
      await page.waitForSelector(control);
      assert.equal(
        await page.getAttribute("html", "lang"),
        lang === "zh" ? "zh-CN" : "en",
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      if (name === "sessions") {
        assert.equal(await page.locator(".seat.empty").count(), 4);
        assert(await page.isHidden("#save"));
        const log = {
          name: "private.jsonl",
          mimeType: "application/json",
          buffer: Buffer.from(
            JSON.stringify({
              type: "response_item",
              timestamp: "2026-01-01T00:00:00Z",
              payload: {
                type: "function_call",
                name: "Read",
                call_id: "local",
              },
            }),
          ),
        };
        await page.setInputFiles("#files", [log, log]);
        await page.waitForFunction(
          () => document.getElementById("waiting").textContent === "2",
        );
        assert(!(await page.innerText("body")).includes(log.name));
      }
      if (name === "trace") {
        await page.click("#makeKit");
        await page.locator("#kitImage[src]").evaluate((img) => img.decode());
        assert(await page.isEnabled("#kitSave"));
        await page.click("#kitClose");
        assert.equal(
          await page.getAttribute("#officeHome", "href"),
          "review.html#" + lang,
        );
      }
      if (name === "compare") {
        assert.equal(
          await page.getAttribute("#tour", "href"),
          "review.html#" + lang,
        );
        await page.click("#useProject");
        assert.deepEqual(await page.locator(".role code").allTextContents(), [
          "start",
          "test",
        ]);
        assert(await page.isDisabled("#managerAction"));
      }
      if (name === "issue") {
        assert.equal(
          await page.getAttribute("#recording", "href"),
          "review.html#" + lang,
        );
        assert.equal(
          await page.textContent("#run + code"),
          "node office/cli.mjs --open",
        );
        assert.equal(await page.inputValue("#target"), "");
        await page.evaluate(() => {
          Object.defineProperty(navigator, "clipboard", {
            value: {
              writeText: async (value) => {
                window.sharedIssue = value;
              },
            },
          });
          window.fetch = async (url) => {
            if (
              url !== "https://api.github.com/repos/example/project/issues/12"
            )
              throw Error("Unexpected request");
            return new Response(
              JSON.stringify({
                number: 12,
                html_url: "https://github.com/example/project/issues/12",
                title: "Test",
                body: "Private draft",
              }),
            );
          };
        });
        await page.fill("#target", "example/project#12");
        await page.click("#load");
        await page.fill("#focus", "Check keyboard focus");
        await page.click("#share");
        assert.equal(
          await page.evaluate(() => window.sharedIssue),
          "https://bingguanqi.github.io/pixel-crew/issue.html#" +
            lang +
            "/example/project/12",
        );
        assert(
          (await page.inputValue("#goal")).includes("Check keyboard focus"),
        );
      }
      if (name === "review") {
        await page.click("#showFinal");
        await page.click("#launch");
        assert.equal(
          await page.inputValue("#command"),
          "node office/cli.mjs --open",
        );
        await page.click("#close");
      }
      await page.click(".kit-back a:visible");
      await page.waitForURL(start + "#" + lang);
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
}

// Keep simulated model traffic in this test process. A packaged office has
// to perform discovery, a fresh challenge and persistence through the real UI.
async function checkLocalRoute(page, previousPort) {
  await page.click("nav [data-a=view0]");
  await page.click("[data-a=personstaff-0]");
  await page.click("[data-a=editstaff-0]");
  if (previousPort) {
    assert.equal(await page.inputValue("[name=provider]"), "local");
    assert.equal(await page.inputValue("[name=port]"), previousPort);
    assert.equal(await page.inputValue("[name=model]"), "package-test");
    await page.waitForSelector("#routeState.ok");
    await page.click("#editor [data-a=close]");
    await page.click("[data-a=personstaff-0]");
    await page.click("[data-a=assignstaff-0]");
    assert.equal(await page.inputValue("#picks select"), "staff-0");
    assert.match(await page.innerText(".routeCard"), /package-test/);
    await page.waitForSelector(".routeCard small.ok");
    await page.click("#dispatch [data-a=close]");
    return previousPort;
  }
  const requests = [];
  const fixture = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    requests.push([req.method, req.url]);
    assert.equal(req.headers.authorization, undefined);
    if (req.method === "GET")
      return res.end(JSON.stringify({ data: [{ id: "package-test" }] }));
    const { model, messages } = JSON.parse(raw);
    const prompt = messages[0].content;
    const challenge = prompt.match(/PC-[a-f0-9]{10}/)?.[0];
    if (challenge) {
      assert.equal(model, "package-test");
      assert.doesNotMatch(prompt, /Read the packaged manifest/);
    } else {
      assert.equal(model, "one-job-only");
      assert.match(prompt, /Read the packaged manifest/);
      assert.match(prompt, /toolReceipts[\s\S]*pixel-crew/);
    }
    const text = challenge || "Packaged manifest received";
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ text }) } }],
      }),
    );
  });
  fixture.listen(0, "127.0.0.1");
  await once(fixture, "listening");
  const localPort = String(fixture.address().port);
  try {
    await page.selectOption("[name=provider]", "local");
    await page.fill("[name=port]", localPort);
    await page.click("#loadModels");
    await page.selectOption("#localChoice", "package-test");
    await page.click("#probe");
    await page.waitForSelector("#routeState.ok");
    await page.click("#editor button[type=submit]");
    await page.waitForSelector("dialog", { state: "hidden" });
    await page.click("[data-a=personstaff-0]");
    await page.click("[data-a=assignstaff-0]");
    await page.fill("#dispatch textarea", "Read the packaged manifest");
    await page.check("#useTools");
    await page.click(".changeModel");
    assert.equal(await page.inputValue("[name=port]"), localPort);
    await page.fill("[name=model]", "one-job-only");
    await page.click("#orderModel .primary");
    await page.waitForSelector(".jobModelBadge");
    assert.equal(requests.length, 2);
    await page.click("#dispatch .primary");
    await page.waitForSelector("[data-a=accept]");
    await page.click("[data-a=accept]");
    await page.waitForSelector("dialog", { state: "hidden" });
    assert.deepEqual(requests, [
      ["GET", "/v1/models"],
      ["POST", "/v1/chat/completions"],
      ["POST", "/v1/chat/completions"],
    ]);
    return localPort;
  } finally {
    fixture.closeAllConnections();
    fixture.close();
  }
}

// Exercise the installed replay after restarting with the fixture offline.
async function checkSavedDelivery(page, jobs) {
  const job = jobs[1];
  await page.goto(url + "/#job=" + job.id);
  await page.locator(".callTiming > summary").press("Enter");
  await page.locator(".replayScrub").press("End");
  assert.match(await page.innerText(".replayState"), /Delivered/);
  assert(await page.isDisabled('[data-replay="parallel"]'));
  await page.locator(".shareMarkdown > summary").press("Enter");
  const report = page.waitForEvent("download");
  await page.click(".shareMarkdown a");
  const md = await report;
  assert.equal(md.suggestedFilename(), "pixel-crew-timeline.md");
  const content = readFileSync(await md.path(), "utf8");
  assert.match(content, /1 model call ·/);
  assert.equal(content, await page.inputValue(".shareMarkdown textarea"));
  assert.doesNotMatch(
    content,
    /one-job-only|Read the packaged manifest|Packaged manifest received|Assistant|https?:/i,
  );
  await page.locator(".shareMotion summary").press("Enter");
  await page
    .locator(".shareMotion img[src]")
    .evaluate((image) => image.decode());
  const download = page.waitForEvent("download");
  await page.click(".shareMotion a");
  const svg = readFileSync(await (await download).path(), "utf8");
  assert.match(svg, /Model calls/);
  assert.doesNotMatch(
    svg,
    /one-job-only|Read the packaged manifest|Packaged manifest received|Assistant|<script|href=/i,
  );
  const state = await (await fetch(url + "/api")).json();
  assert.deepEqual(state.jobs, jobs);
  console.log(
    "Approved override restored, replayed and exported with the model offline",
  );
}

const win = process.platform === "win32";
const python = win ? "python" : "python3";
const root = mkdtempSync(join(tmpdir(), "像素 office "));
const release =
  process.argv[2] === "--release" ? resolve(process.argv[3]) : null;
const zip = join(root, "desktop.zip");
const dir = join(root, "Pixel Crew");
const port = String(35000 + (process.pid % 4000));
const url = "http://127.0.0.1:" + port;
const hash = (path) =>
  createHash("sha256").update(readFileSync(path)).digest("hex");
let browser;
try {
  if (process.argv[2] && !release) {
    const source = resolve(process.argv[2]);
    execFileSync(
      python,
      ["-B", "tools/desktop/build.py", source, zip, process.argv[3]],
      { stdio: "inherit" },
    );
  } else {
    const file = execFileSync(
      win ? "cmd.exe" : "npm",
      win
        ? ["/d", "/c", "npm pack --silent --ignore-scripts"]
        : ["pack", "--silent", "--ignore-scripts"],
      {
        encoding: "utf8",
        env: { ...process.env, npm_config_pack_destination: root },
      },
    ).trim();
    const source = join(root, file);
    const slim = join(root, "cli.tgz");
    execFileSync(
      python,
      [
        "-B",
        "tools/desktop/build.py",
        source,
        zip,
        hash(source),
        "--cli",
        slim,
      ],
      { stdio: "inherit" },
    );
    if (release) {
      execFileSync(python, ["tools/desktop/compare.py", slim, zip, release], {
        stdio: "inherit",
      });
      const board = join(root, "board.html");
      execFileSync(process.execPath, ["tools/actions/build.mjs", board]);
      assert.equal(
        hash(join(release, "pixel-crew-actions.html")),
        hash(board),
        "Actions board differs from build",
      );
      console.log("pixel-crew-actions.html matched");
    }
    const target = join(root, "installed");
    const input = release ? join(release, "pixel-crew.tgz") : slim;
    copyFileSync(input, join(root, "install.tgz"));
    const args = [
      "install",
      "--prefix",
      "installed",
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "install.tgz",
    ];
    execFileSync(
      win ? "cmd.exe" : "npm",
      win ? ["/d", "/c", "npm " + args.join(" ")] : args,
      { cwd: root, stdio: "inherit" },
    );
    const installed = join(target, "node_modules", "pixel-crew");
    checkDocs(installed, true);
    const version = JSON.parse(readFileSync("package.json")).version;
    assert.equal(
      execFileSync(
        process.execPath,
        [join(installed, "cli.mjs"), "--version"],
        { encoding: "utf8" },
      ).trim(),
      version,
    );
    assert.equal(
      readFileSync(join(installed, "public/guide.html"), "utf8"),
      readFileSync("public/guide.html", "utf8"),
    );
  }
  const launchZip = release ? join(release, "pixel-crew-desktop.zip") : zip;
  if (win) execFileSync(python, ["-m", "zipfile", "-e", launchZip, root]);
  else execFileSync("unzip", ["-q", launchZip, "-d", root]);
  const pkg = JSON.parse(readFileSync(join(dir, "office/package.json")));
  // An explicit tarball may predate the version flag and settings label.
  const verifyVersion = !process.argv[2] || Boolean(release);
  if (verifyVersion)
    assert.equal(
      execFileSync(
        process.execPath,
        [join(dir, "office/cli.mjs"), "--version"],
        {
          encoding: "utf8",
          cwd: dir,
        },
      ).trim(),
      pkg.version,
    );
  browser = await chromium.launch();
  if (verifyVersion) {
    checkDocs(join(dir, "office"));
    const guide = await browser.newPage({
      offline: true,
      javaScriptEnabled: false,
      viewport: { width: 320, height: 820 },
    });
    const requests = [];
    guide.on("request", (r) => {
      if (!r.url().startsWith("file:")) requests.push(r.url());
    });
    await guide.goto(pathToFileURL(join(dir, "START-HERE.html")).href);
    for (const lang of ["en", "zh"]) {
      await guide.locator("#" + lang).waitFor();
      assert(
        await guide.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      const summary = guide.locator("main:visible .localSetup summary");
      await summary.press("Enter");
      assert.equal(
        await guide.locator("main:visible details[open]").count(),
        1,
      );
      assert.match(await guide.innerText("main:visible .localSetup"), /11434/);
      for (const [section, label] of [
        ["routeSetup", lang === "zh" ? "本单换模型" : "Change model"],
        ["replaySetup", "SVG"],
      ]) {
        const entry = guide.locator("main:visible ." + section);
        await entry.locator("summary").press("Enter");
        assert((await entry.innerText()).includes(label));
      }
      await guide.locator("main:visible .runSetup summary").press("Enter");
      assert.equal(
        await guide.innerText("main:visible .runSetup .cmd"),
        "node office/cli.mjs --github BingGuanqi/pixel-crew --open",
      );
      assert(
        await guide.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await guide.locator("header a:visible").click();
    }
    await guide.close();
    await checkToolkit(browser, dir);
    assert.deepEqual(requests, []);
  }
  const runs = [
    { locale: "zh-CN", folder: dir },
    { locale: "en-US", folder: dir },
  ];
  if (verifyVersion) {
    // Reuse only the runtime files, with the source layout and no installed packages.
    const source = join(root, "Source code");
    cpSync(join(dir, "office"), source, { recursive: true });
    for (const name of ["Start.cmd", "Start.command"])
      copyFileSync(name, join(source, name));
    assert(!existsSync(join(source, "node_modules")));
    runs.push({ locale: "en-US", folder: source });
  }
  const hook = pathToFileURL(resolve("tools/desktop/opener.mjs")).href;
  let approved, checkedPort, delivery;
  for (const { locale, folder } of runs) {
    const fromSource = folder !== dir;
    const [cmd, ...args] = win
      ? ["cmd.exe", "/d", "/c", "Start.cmd"]
      : process.platform === "darwin"
        ? [join(folder, "Start.command")]
        : ["sh", "Start.command"];
    const child = spawn(cmd, args, {
      cwd: folder,
      env: {
        HOME: root,
        USERPROFILE: root,
        PATH: process.env.PATH,
        PORT: port,
        NODE_OPTIONS: "--import=" + hook,
        PIXEL_CREW_NO_OPEN: fromSource ? "0" : "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let messages = "";
    child.stderr.on("data", (chunk) => (messages += chunk));
    try {
      await new Promise((ok, fail) => {
        const timer = setTimeout(
          () => fail(Error("Launcher timed out")),
          12000,
        );
        timer.unref();
        let log = "";
        child.stdout.on("data", (data) => {
          log += data;
          if (log.includes(url)) {
            clearTimeout(timer);
            ok();
          }
        });
        child.on("error", fail);
        child.on("exit", (code) =>
          fail(Error("Exited " + code + " " + log + messages)),
        );
      });
      const page = await browser.newPage({ locale });
      const external = [];
      await page.route("**/*", (route) => {
        const address = new URL(route.request().url());
        if (address.origin === url) return route.continue();
        external.push(address.origin);
        return route.abort();
      });
      await page.goto(url);
      await page.waitForSelector("nav [data-a=view5]");
      if (verifyVersion) {
        await page.click("#tools [data-a=settings]");
        assert.equal(
          await page.innerText("dialog .officeVersion"),
          "Pixel Crew v" + pkg.version,
        );
        const lang = locale === "zh-CN" ? "zh" : "en";
        const link = page.locator('dialog a[href="/guide.html#' + lang + '"]');
        const [help] = await Promise.all([
          page.waitForEvent("popup"),
          link.click(),
        ]);
        await help.locator("#" + lang).waitFor({ timeout: 5000 });
        assert.equal(help.url(), url + "/guide.html#" + lang);
        await help.close();
        await page.click("dialog [data-a=close]");
      }
      if (!approved || fromSource) {
        assert.equal((await (await fetch(url + "/api")).json()).jobs.length, 0);
        await page.click("#current [data-a=flowdaily]");
        await page.click("[data-a=rundaily]");
        await page.click("[data-a=accept]");
        await page.waitForSelector("dialog", { state: "hidden" });
      }
      if (verifyVersion && !fromSource) {
        checkedPort = await checkLocalRoute(page, checkedPort);
        console.log(
          "Local chat fixture",
          locale,
          approved ? "restored" : "checked and saved",
        );
      }
      const { jobs, staff } = await (await fetch(url + "/api")).json();
      if (verifyVersion && !fromSource) {
        assert.equal(jobs.length, 2);
        assert.equal(
          staff.find((person) => person.id === "staff-0").model,
          "package-test",
        );
        const result = jobs[1];
        assert.equal(result.status, "complete");
        assert.equal(result.team[0].route.model, "one-job-only");
        assert.equal(result.calls.length, 1);
        assert.equal(result.evidence[0].tool, "project");
        assert.equal(result.answer, "Packaged manifest received");
        if (delivery) {
          assert.deepEqual(result, delivery);
          await checkSavedDelivery(page, jobs);
        } else delivery = result;
      } else assert.equal(jobs.length, 1);
      const [job] = jobs;
      assert.equal(job.status, "complete");
      assert.ok(job.review.result.includes(pkg.version));
      assert.equal(job.calls, undefined);
      if (fromSource) {
        assert.notEqual(job.id, approved);
        assert.equal(
          JSON.parse(readFileSync(join(folder, ".data/jobs.json"))).jobs[0].id,
          job.id,
        );
        assert(!existsSync(join(folder, "node_modules")));
      } else {
        if (approved) assert.equal(job.id, approved);
        approved = job.id;
      }
      assert.equal(
        messages.split("Open this address manually").length - 1,
        fromSource ? 1 : 0,
        messages,
      );
      if (fromSource) assert(messages.includes(url), messages);
      await page.close();
      assert.deepEqual(external, []);
      console.log(
        process.platform,
        fromSource ? "source" : "desktop",
        locale,
        pkg.version,
        job.status,
        job.id,
      );
    } finally {
      if (child.pid && child.exitCode === null && !child.signalCode) {
        const done = once(child, "exit");
        if (win)
          execFileSync("taskkill.exe", ["/pid", String(child.pid), "/t", "/f"]);
        else child.kill();
        await done;
      }
    }
  }
} finally {
  await browser?.close();
  rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
