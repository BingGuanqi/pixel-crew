import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { cliMissing, discover, publicCatalog } from "../lib/staff.mjs";
import processes, { spawn } from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { delimiter, dirname, join } from "node:path";
import { existsSync } from "node:fs";

test("CLI discovery checks files without running a command or publishing paths", (t) => {
  const dir = mkdtempSync(tmpdir() + "/missing cli ");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const env = { PATH: dir };
  assert.equal(cliMissing("chat", env), undefined);
  assert.equal(cliMissing("codex", env), "codex");
  assert.equal(cliMissing("claude", env), "claude");
  assert.equal(cliMissing("codex", { PATH: "." }), undefined);
  const marker = join(dir, "ran");
  const cmd = join(dir, process.platform === "win32" ? "codex.exe" : "codex");
  writeFileSync(cmd, `#!/bin/sh\necho ran > "${marker}"\n`, { mode: 0o755 });
  assert.equal(
    cliMissing("codex", { PATH: dirname(process.execPath) + delimiter + dir }),
    undefined,
  );
  assert.equal(
    cliMissing("codex", { ...env, CREW_CLI: process.execPath }),
    undefined,
  );
  assert.equal(
    cliMissing("codex", { ...env, CREW_CLI: join(dir, "not here") }),
    "CREW_CLI",
  );
  assert.equal(cliMissing("claude", { ...env, CREW_CLI: cmd }), "claude");
  assert.equal(existsSync(marker), false);
});
import { probe } from "../lib/probes.mjs";

test(
  "模型实测区分模型与协议、校验随机码、超时与部分回复",
  { timeout: 140000 },
  async (t) => {
    const store = mkdtempSync(tmpdir() + "/crew-probes-");
    let stopService;
    t.after(async () => {
      // Windows holds the SQLite file open until the service exits.
      await stopService?.();
      rmSync(store, { recursive: true, force: true, maxRetries: 3 });
    });
    const seen = [];
    const mock = createServer(async (req, res) => {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      const payload = JSON.parse(raw),
        txt = payload.input || payload.messages[0].content;
      const nonce = txt.match(/PC-[a-f0-9]{10}/)?.[0];
      seen.push({ model: payload.model, nonce, txt });
      if (payload.model === "slow") return;
      if (payload.model === "bad") {
        res.writeHead(429);
        return res.end();
      }
      const output = JSON.stringify({
        text: payload.model === "wrong" ? "incorrect" : nonce,
      });
      const blocks = [output.slice(0, 6), output.slice(6)].map((text) => ({
        type: payload.input ? "output_text" : "text",
        text,
      }));
      if (req.url.endsWith("messages"))
        res.end(JSON.stringify({ content: blocks }));
      else if (req.url.endsWith("responses"))
        res.end(
          JSON.stringify({
            output: [{ content: blocks }],
            status: payload.model === "short" ? "incomplete" : "completed",
          }),
        );
      else
        res.end(
          JSON.stringify({ choices: [{ message: { content: blocks } }] }),
        );
    });
    mock.listen(0, "127.0.0.1");
    await once(mock, "listening");
    t.after(() => {
      mock.closeAllConnections();
      mock.close();
    });
    const baseUrl = "http://127.0.0.1:" + mock.address().port + "/v1";
    writeFileSync(
      store + "/providers.json",
      JSON.stringify({
        providers: [
          null,
          {
            name: "private-example",
            wire: "chat",
            baseUrl,
            models: "secret-example",
          },
          ...["chat", "messages", "responses"].map((wire) => ({
            name: "线下测试",
            wire,
            baseUrl,
            models: ["one", "two", "wrong", "bad", "slow"],
          })),
        ],
      }),
    );
    const port = 16500 + (process.pid % 3000);
    const service = spawn(process.execPath, ["server.mjs"], {
      env: {
        PATH: process.env.PATH,
        HOME: store,
        CREW_DATA: store,
        PORT: String(port),
        USERPROFILE: store,
        CREW_CLI: store + "/unavailable-cli",
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await once(service.stdout, "data");
    stopService = async () => {
      if (service.exitCode === null && !service.signalCode) {
        const done = once(service, "exit");
        service.kill();
        await done;
      }
    };
    const url = "http://127.0.0.1:" + port;
    const catalog = await (await fetch(url + "/catalog")).json();
    const channels = catalog.providers.filter((p) =>
      p.label.includes("线下测试"),
    );
    assert.equal(channels.length, 3);
    const target = channels.find((c) => c.wire === "chat");
    // A CLI can finish with a different error after a transient server retry.
    const check = {
      model: "one",
      ok: false,
      info: "退出码 1 · 429",
      retry: { count: 2, status: 500 },
      time: Date.now(),
      ms: 900,
    };
    const denied = {
      ...check,
      model: "two",
      info: "退出码 1 · 403",
      retry: { count: 1, status: 429 },
    };
    writeFileSync(
      store + "/checks.json",
      JSON.stringify({
        [target.id]: {
          ...check,
          history: [
            denied,
            { ...check, model: "limited", info: "退出码 1 · quota" },
            {
              ...check,
              model: "login",
              info: "退出码 1 · not logged in",
              retry: undefined,
            },
          ],
        },
      }),
    );
    const browser = await chromium.launch();
    t.after(() => browser.close());
    const page = await browser.newPage({
      locale: "zh-CN",
      viewport: { width: 390, height: 800 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.name));
    page.setDefaultTimeout(7000);
    await page.goto(url);
    await page.click("[data-a=personstaff-0]");
    await page.click("[data-a=editstaff-0]");
    assert.match(await page.innerText(".providerWarnings"), /#2 · models/);
    assert.doesNotMatch(
      JSON.stringify(catalog),
      /private-example|secret-example|127\.0\.0\.1/,
    );
    await page.fill("[name=instructions]", "不得放入实测的岗位说明");
    await page.selectOption("[name=provider]", target.id);
    const lastFailure = await page.innerText("#routeState");
    assert.match(lastFailure, /退出码 1 · 429.*重试 2 次.*HTTP 500/);
    assert.match(lastFailure, /请求受限.*额度/);
    assert.doesNotMatch(lastFailure, /服务或网关返回错误/);
    const english = await browser.newPage({ locale: "en-US" });
    await english.goto(url);
    await english.click("[data-a=personstaff-0]");
    await english.click("[data-a=editstaff-0]");
    await english.selectOption("[name=provider]", target.id);
    assert.match(
      await english.innerText("#routeState"),
      /Exit code 1 · 429.*retry triggered by HTTP 500.*rate limit/,
    );
    await english.fill("[name=model]", "two");
    assert.match(
      await english.innerText("#routeState"),
      /Exit code 1 · 403.*retry triggered by HTTP 429.*model permissions/,
    );
    assert.doesNotMatch(
      await english.innerText("#routeState"),
      /retry later|quota reached/,
    );
    await english.fill("[name=model]", "limited");
    assert.match(await english.innerText("#routeState"), /rate limit/);
    await english.fill("[name=model]", "login");
    assert.match(await english.innerText("#routeState"), /model permissions/);
    await english.close();
    await page.click("#probe");
    await page.waitForSelector("#routeState.ok");
    await page.fill("[name=model]", "wrong");
    assert.match(await page.innerText("#routeState"), /尚未实测/);
    await page.click("#probe");
    await page.waitForSelector("#routeState.no");
    assert.match(await page.innerText("#routeState"), /返回值不符/);
    await page.fill("[name=model]", "bad");
    await page.click("#probe");
    await page.waitForFunction(() =>
      document.querySelector("#routeState")?.textContent.includes("HTTP 429"),
    );
    assert.match(
      await page.innerText("#routeState"),
      /请求受限.*额度.*稍后重试/,
    );
    assert.equal(await page.inputValue("[name=provider]"), target.id);
    assert.equal(await page.inputValue("[name=model]"), "bad");
    assert(await page.isEnabled("#probe"));
    await page.fill("[name=model]", "one");
    assert.match(await page.innerText("#routeState"), /通过/);
    // Test again instead of accepting a cached successful result.
    const priorChecks = seen.length;
    await page.click("#probe");
    await page.waitForSelector("#routeState.ok");
    assert.equal(seen.length, priorChecks + 1);
    assert.equal(seen.at(-1).model, "one");
    assert.doesNotMatch(await page.innerText("#routeState"), /429|请求受限/);
    assert.equal(
      await page.inputValue("[name=instructions]"),
      "不得放入实测的岗位说明",
    );
    await page.click("#editor button[type=submit]");
    await page.waitForSelector("dialog", { state: "hidden" });
    const before = seen.length;
    await page.click("#new");
    await page.click("dialog [data-a=custom]");
    const cards = page.locator(".routeCard");
    assert.equal(await cards.count(), 2);
    const local = cards.filter({ hasText: "线下测试" });
    assert.match(await local.innerText(), /校验通过/);
    const draft = "Draft stays local";
    await page.fill("#dispatch textarea", draft);
    await page.check("#useTools");
    // One person can leave and rejoin a shared group without a probe or dispatch.
    const shared = cards.filter({ hasText: "Codex CLI" });
    assert.match(await shared.innerText(), /未找到 CREW_CLI/);
    assert.doesNotMatch(await shared.innerText(), /unavailable-cli/);
    assert.match(await page.innerText("#reviewInputs"), /CREW_CLI/);
    await shared.locator(".changeModel").click();
    await page.selectOption("[name=targetId]", "staff-1");
    await page.selectOption("[name=provider]", target.id);
    await page.fill("[name=model]", "two");
    await page.click("#orderModel .primary");
    assert.equal(await cards.count(), 3);
    const changed = cards.filter({ hasText: "仅本单" });
    assert.match(await changed.innerText(), /two/);
    await changed.locator(".changeModel").click();
    await page.click("#defaults");
    assert.equal(await cards.count(), 2);
    await shared.locator(".changeModel").click();
    await page.selectOption("[name=provider]", target.id);
    await page.click("#orderModel .primary");
    assert.equal(await cards.count(), 1);
    assert.equal(
      (await cards.locator(".jobModelBadge").innerText()).split("、").length,
      4,
    );
    await cards.locator(".changeModel").click();
    await page.click("#defaults");
    assert.equal(await cards.count(), 2);
    assert.equal(seen.length, before);
    let unblock;
    const gate = new Promise((resolve) => {
      unblock = resolve;
    });
    const payloads = [];
    await page.route("**/api", async (route) => {
      if (route.request().method() === "POST") {
        payloads.push(route.request().postDataJSON());
        await gate;
      }
      await route.continue();
    });
    await local.locator(".probeRoute").click();
    await page.waitForSelector("#dispatch .primary:disabled");
    assert.match(await local.innerText(), /请求模型中/);
    await local.getByText(/\d+ \/ 75 秒/).waitFor();
    await page.selectOption("#strategy", "solo");
    await page.selectOption("#picks select", "staff-1");
    assert.equal(await cards.count(), 1);
    assert.doesNotMatch(await cards.first().innerText(), /线下测试|校验通过/);
    unblock();
    await page.waitForSelector("#dispatch .primary:enabled");
    assert.deepEqual(payloads, [
      { action: "probe", provider: target.id, model: "one" },
    ]);
    assert.equal(seen.length, before + 1);
    assert(!seen.at(-1).txt.includes(draft));
    assert.equal(await page.inputValue("#dispatch textarea"), draft);
    assert.equal(await page.isChecked("#useTools"), true);
    await page.selectOption("#picks select", "staff-0");
    assert.match(await local.innerText(), /校验通过/);
    await page.unroute("**/api");
    // A failed check must not submit or erase the draft.
    const codex = cards.filter({ hasText: "Codex CLI" });
    await page.selectOption("#picks select", "staff-1");
    await codex.locator(".probeRoute").press("Enter");
    await codex.locator("small.no").waitFor();
    assert.match(await codex.locator(".routeHint").innerText(), /CREW_CLI/);
    assert.doesNotMatch(await codex.innerText(), /unavailable-cli/);
    assert.equal(await page.inputValue("#dispatch textarea"), draft);
    assert.equal(await page.locator("#dispatch .primary").isEnabled(), true);

    const time = "#dispatch input[type=datetime-local]";
    await page.fill(time, "2032-02-14T10:24");
    await codex.locator(".changeModel").press("Enter");
    const order = page.locator("#orderModel");
    assert.match(await order.innerText(), /CREW_CLI/);
    const beforeSwitch = seen.length;
    await order.locator(".tryLocal").press("Enter");
    assert.equal(await order.locator("[name=provider]").inputValue(), "local");
    assert(await order.locator("[name=port]:focus").count());
    assert(await order.locator(".tryLocal").isHidden());
    assert(await order.locator("#probe").isDisabled());
    await order.locator("[name=port]").fill("11434");
    await order.locator("[name=model]").fill("draft-model");
    await order.locator("[name=provider]").selectOption("codex");
    await order.locator(".tryLocal").click();
    assert.equal(
      await order.locator("[name=model]").inputValue(),
      "draft-model",
    );
    assert.equal(await order.locator("[name=port]").inputValue(), "11434");
    assert.equal(seen.length, beforeSwitch);
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".changeModel:focus").count(), 1);
    assert.match(await cards.innerText(), /Codex CLI/);
    assert.equal(await page.inputValue(time), "2032-02-14T10:24");
    assert.equal(await page.inputValue("#dispatch textarea"), draft);
    await codex.locator(".changeModel").click();
    await page.selectOption("[name=provider]", target.id);
    await page.fill("[name=model]", "two");
    await page.click("#probe");
    await page.waitForSelector("#routeState.ok");
    assert(!seen.at(-1).txt.includes(draft));
    await page.click("#orderModel .primary");
    assert.equal(await page.inputValue(time), "2032-02-14T10:24");
    assert.equal(await page.inputValue("#dispatch textarea"), draft);
    assert(await page.isChecked("#useTools"));
    assert.match(await cards.innerText(), /校验通过/);
    assert.match(await cards.innerText(), /仅本单/);
    await page.selectOption("#picks select", "staff-0");
    await page.selectOption("#picks select", "staff-1");
    assert.match(await cards.innerText(), /Codex CLI/);

    // Closing during a check must not write into a newly opened form.
    const pending = Promise.withResolvers();
    await page.route("**/api", async (route) => {
      if (route.request().method() === "POST") await pending.promise;
      await route.continue();
    });
    await page.selectOption("#picks select", "staff-0");
    const done = page.waitForResponse((r) => r.request().method() === "POST");
    await local.locator(".probeRoute").click();
    await page.waitForSelector("#dispatch .primary:disabled");
    await page.click("dialog .group [data-a=close]");
    await page.click("#new");
    await page.click("[data-a=start-onboarding]");
    const nextDraft = await page.inputValue("#dispatch textarea");
    pending.resolve();
    await (await done).finished();
    assert.equal(await page.inputValue("#dispatch textarea"), nextDraft);
    assert.equal(await local.count(), 0);
    assert.equal(await page.locator("#dispatch .primary").isEnabled(), true);
    await page.click("dialog .group [data-a=close]");
    await page.unroute("**/api");
    const probe = (provider, model) =>
      fetch(url + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "probe", model, provider }),
      });
    for (const c of channels) {
      const check = await (await probe(c.id, "two")).json();
      assert.equal(check.latest.ok, true);
    }
    const short = await (
      await probe(channels.find((c) => c.wire === "responses").id, "short")
    ).json();
    assert.equal(short.latest.ok, false);
    assert.match(short.latest.info, /截断/);
    assert.equal(
      (await (await probe(target.id, "bad")).json()).latest.info,
      "HTTP 429",
    );
    if (process.env.CREW_LONG_TEST) {
      const stalled = probe(target.id, "slow");
      await new Promise((r) => setTimeout(r, 1000));
      const pending = (await (await fetch(url + "/api")).json()).checking;
      assert.equal(pending.provider, target.id);
      assert.equal(pending.model, "slow");
      assert.equal((await probe(target.id, "two")).status, 409);
      assert.equal((await (await stalled).json()).latest.info, "75 秒超时");
      assert((await (await probe(target.id, "two")).json()).latest.ok);
    }
    const state = await (await fetch(url + "/api")).json();
    assert.equal(state.jobs.length, 0);
    assert.equal(state.checking, undefined);
    assert(
      state.checks[target.id].history.some((r) => r.model === "one" && r.ok),
    );
    assert.equal(new Set(seen.map((x) => x.nonce)).size, seen.length);
    const records = readFileSync(store + "/checks.json", "utf8");
    assert(
      seen.every(
        (v) =>
          v.nonce && !v.txt.includes("岗位说明") && !records.includes(v.nonce),
      ),
    );
    const en = await browser.newPage({ locale: "en-US" });
    await en.goto(url);
    await en.click("[data-a=settings]");
    assert.match(await en.innerText(".providerWarnings"), /#2 · Use an array/);
    const config = JSON.parse(readFileSync(store + "/providers.json", "utf8"));
    config.providers.splice(0, 2);
    writeFileSync(store + "/providers.json", JSON.stringify(config));
    const refreshed = en.waitForResponse((r) => r.url() === url + "/catalog");
    await en.click("dialog [data-a=refresh]");
    assert.deepEqual((await (await refreshed).json()).warnings, []);
    await en.waitForSelector("dialog", { state: "hidden" });
    await en.click("[data-a=settings]");
    assert.equal(await en.locator(".providerWarnings").count(), 0);
    assert.deepEqual(errors, []);
  },
);

test("Bad provider entries stay local and do not disable other channels", (t) => {
  const dir = mkdtempSync(tmpdir() + "/provider-check-");
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const inspect = () => publicCatalog(discover(dir));
  assert.deepEqual(inspect().warnings, []);
  for (const [text, code] of [
    ["{private-value", "json"],
    ["null", "list"],
    ['{"providers":{}}', "list"],
  ]) {
    writeFileSync(dir + "/providers.json", text);
    const catalog = inspect();
    assert.equal(catalog.providers.length, 2);
    assert.deepEqual(catalog.warnings, [{ code }]);
  }
  const good = {
    name: "ok",
    wire: "chat",
    baseUrl: "http://localhost:11434/v1",
    models: ["ok"],
  };
  const providers = [
    null,
    { ...good, name: 3 },
    { ...good, wire: "other" },
    { ...good, models: "private-value" },
    { ...good, baseUrl: "invalid" },
    {
      ...good,
      baseUrl: "https://private-value.invalid",
      keyEnv: "PC_MISSING_ENV_634324",
    },
    good,
  ];
  writeFileSync(
    dir + "/providers.json",
    "\uFEFF" + JSON.stringify({ providers }),
  );
  const catalog = inspect();
  assert.deepEqual(
    catalog.warnings,
    ["entry", "name", "wire", "models", "url", "key"].map((code, i) => ({
      code,
      index: i + 1,
    })),
  );
  assert.equal(catalog.providers.length, 3);
  assert.doesNotMatch(
    JSON.stringify(catalog),
    /private-value|PC_MISSING|localhost/,
  );
});

test("Claude checks keep retry evidence separate from the final answer", async (t) => {
  const dir = mkdtempSync(tmpdir() + "/crew-cli-");
  const provider = { id: "claude", label: "Claude Code", wire: "claude" };
  const catalog = { providers: new Map([[provider.id, provider]]) };
  const launch = spawn;
  // Exercise the actual stdin, stream parser and exit handling without using an account.
  const mock = t.mock.method(processes, "spawn", (cmd, args, opts) => {
    assert.equal(cmd, "claude");
    assert.equal(args[args.indexOf("--tools") + 1], "");
    assert.equal(args[args.indexOf("--output-format") + 1], "stream-json");
    assert(
      args.includes("--no-session-persistence") &&
        args.includes("--strict-mcp-config"),
    );
    return launch(
      process.execPath,
      [
        "-e",
        `
      const input = require("node:fs").readFileSync(0, "utf8");
      const text = input.match(/PC-[a-f0-9]+/)[0];
      const mode = process.argv[1];
      const send = event => console.log(JSON.stringify({private: "discard-me", ...event}));
      send({type:"system",subtype:"init"});
      send({type:"system",subtype:"api_retry",error_status:"discard-me"});
      console.log("incomplete line");
      send({type:"system",subtype:"api_retry",error_status:500});
      send({type:"assistant",result:JSON.stringify({text})});
      if(mode === "partial") process.exitCode=0;
      else if(mode === "error") {
        send({type:"result",is_error:true,result:"HTTP 429 discard-me"});
        process.exitCode=1;
      } else send({type:"result",is_error:mode==="failed",structured_output:{text}});
    `,
        args.at(-1),
      ],
      opts,
    );
  });
  t.after(() => {
    mock.mock.restore();
    syncBuiltinESMExports();
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  syncBuiltinESMExports();
  for (const model of ["ok", "partial", "failed", "error"]) {
    const seen = [];
    const result = await probe(catalog, dir, provider, model, {
      onProgress: (event) => seen.push(event),
    });
    assert.equal(result.ok, model === "ok", result.info);
    if (model === "error") assert.match(result.info, /429/);
    assert.deepEqual(seen, [
      { initialized: true },
      { retry: { count: 1, status: undefined } },
      { retry: { count: 2, status: 500 } },
    ]);
    assert.deepEqual(result.retry, { count: 2, status: 500 });
    assert.doesNotMatch(JSON.stringify(result), /discard-me|PC-/);
  }
});
