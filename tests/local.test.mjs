import test from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolveProvider, listLocalModels } from "../lib/staff.mjs";

async function listen(t, handler) {
  const server = createServer(handler);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  return String(server.address().port);
}

test("Local discovery accepts one explicit port and only returns model IDs", async (t) => {
  let calls = 0;
  const port = await listen(t, (req, res) => {
    calls++;
    assert.equal(req.url, "/v1/models");
    assert.equal(req.headers.authorization, undefined);
    if (calls === 1) res.writeHead(302, { Location: "/elsewhere" }).end();
    else if (calls === 2) res.end("private".repeat(100000));
    else if (calls === 3) res.end("private");
    else
      res.end(
        JSON.stringify({
          data: [
            null,
            { id: "-a" },
            { id: " bad" },
            { id: "" },
            { id: "a\nb" },
            ...Array.from({ length: 201 }, (_, i) => ({ id: "m" + i })),
          ],
        }),
      );
  });
  const resolve = (id) => resolveProvider({ providers: new Map() }, id);
  for (const value of [
    "",
    "1.2",
    "01",
    "0",
    "65536",
    "1@invalid",
    "443/foo",
    "123?x",
    "1\n",
    "-1",
  ])
    assert.equal(resolve("local-" + value), undefined);
  await assert.rejects(listLocalModels({ url: "http://127.0.0.1:" + port }));
  const route = resolve("local-" + port);
  assert.deepEqual(await listLocalModels(route), {
    error: "http",
    status: 302,
  });
  assert.deepEqual(await listLocalModels(route), { error: "size" });
  assert.deepEqual(await listLocalModels(route), { error: "format" });
  const result = await listLocalModels(route);
  assert.equal(result.models.length, 200);
  assert.equal(result.models[0], "m0");
  assert.equal(result.truncated, true);
  assert.equal(calls, 4);
});

test("Local chat from discovery through isolated check, restart, project receipt and approval", async (t) => {
  const calls = [];
  const modelPort = await listen(t, async (req, res) => {
    assert.equal(req.headers.authorization, undefined);
    let raw = "";
    for await (const chunk of req) raw += chunk;
    calls.push(req.url);
    if (req.method === "GET") {
      assert.equal(raw, "");
      if (calls.length === 1) return res.writeHead(404).end("private response");
      return res.end(
        JSON.stringify({
          data: [{ id: "small" }, { id: "small" }, { id: "<other>" }, null],
        }),
      );
    }
    const body = JSON.parse(raw);
    assert.equal(body.model, calls.length <= 4 ? "small" : "<other>");
    const prompt = body.messages[0].content;
    const code = prompt.match(/PC-[a-f0-9]{10}/)?.[0];
    if (code) assert.doesNotMatch(prompt, /local instructions|toolReceipts/);
    else
      assert.match(
        prompt,
        /local instructions[\s\S]*toolReceipts[\s\S]*pixel-crew/,
      );
    const text = code || "pixel-crew received";
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ text }) } }],
      }),
    );
  });
  const store = mkdtempSync(tmpdir() + "/crew-local-");
  const port = 21000 + (process.pid % 2500);
  const url = "http://127.0.0.1:" + port;
  let service;
  async function stop() {
    if (!service || service.exitCode !== null || service.signalCode) return;
    const ended = once(service, "exit");
    service.kill();
    await ended;
  }
  async function start() {
    service = spawn(process.execPath, ["server.mjs"], {
      env: {
        PATH: store,
        HOME: store,
        USERPROFILE: store,
        CREW_DATA: store,
        PORT: String(port),
      },
      stdio: ["ignore", "pipe", "inherit"],
    });
    await once(service.stdout, "data");
  }
  t.after(async () => {
    await stop();
    rmSync(store, { recursive: true, force: true, maxRetries: 3 });
  });
  await start();
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 360, height: 740 },
  });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const edit = async (p) => {
    await p.goto(url);
    await p.click("[data-a=personstaff-0]");
    await p.click("[data-a=editstaff-0]");
  };
  await edit(page);
  await page.fill("[name=instructions]", "local instructions");
  // Only the isolated store is on PATH. Neither CLI should run on the host.
  await page.selectOption("[name=provider]", "claude");
  assert.match(await page.innerText("#routeState"), /claude not found/);
  assert.equal(await page.innerText("#routeState code"), "claude --version");
  assert.ok(await page.isVisible("#editor .tryLocal"));
  await page.click("#probe");
  await page.waitForSelector("#routeState.no");
  assert.equal(await page.innerText("#routeState code"), "claude --version");
  await page.click("#editor .tryLocal");
  assert.equal(await page.inputValue("[name=provider]"), "local");
  assert.equal(await page.inputValue("[name=port]"), "");
  assert.equal(await page.locator("[name=port]:focus").count(), 1);
  assert.deepEqual(calls, []);
  await page.fill("[name=port]", "65536");
  await page.fill("[name=model]", "my-model");
  assert(await page.isDisabled("#probe"));
  await page.fill("[name=port]", modelPort);
  await page.selectOption("[name=provider]", "codex");
  assert.equal(await page.inputValue("[name=model]"), "");
  await page.selectOption("[name=provider]", "local");
  assert.equal(await page.inputValue("[name=model]"), "my-model");
  assert.deepEqual(calls, []);
  await page.click("#loadModels");
  await page.getByText(/HTTP 404.*manually/).waitFor();
  assert.equal(await page.inputValue("[name=model]"), "my-model");
  await page.click("#loadModels");
  await page.waitForSelector("#localChoice");
  assert.equal(await page.locator("#localChoice option").count(), 3);
  await page.selectOption("#localChoice", "small");
  assert.equal(await page.inputValue("[name=model]"), "small");
  assert.equal(
    await page.inputValue("[name=instructions]"),
    "local instructions",
  );
  assert.equal(await page.locator("#routeState.ok").count(), 0);
  assert(
    await page
      .locator("dialog")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  );
  await page.click("#probe");
  await page.waitForSelector("#routeState.ok");
  await page.fill("[name=port]", "1234");
  assert.equal(await page.locator("#routeState.ok").count(), 0);
  assert(await page.isHidden("#localChoice"));
  await page.fill("[name=port]", modelPort);
  await page.waitForSelector("#routeState.ok");
  await page.click("#editor button[type=submit]");
  await page.waitForSelector("dialog", { state: "hidden" });
  await page.close();
  await stop();
  await start();
  const zh = await browser.newPage({ locale: "zh-CN" });
  zh.setDefaultTimeout(8000);
  zh.on("pageerror", (e) => errors.push(e.message));
  await edit(zh);
  assert.equal(await zh.inputValue("[name=port]"), modelPort);
  assert.equal(await zh.inputValue("[name=model]"), "small");
  assert.match(await zh.innerText("#routeState"), /通过/);
  await zh.click("#editor [data-a=close]");
  await zh.click("#new");
  await zh.click("dialog [data-a=custom]");
  await zh.selectOption("#strategy", "solo");
  await zh.selectOption("#picks select", "staff-0");
  assert.match(await zh.innerText(".routeCard"), /校验通过/);
  await zh.fill("#dispatch textarea", "Name the package in the tool receipt.");
  await zh.check("#useTools");
  await zh.click("#dispatch .primary");
  await zh.waitForSelector("[data-a=accept]");
  const state = () => JSON.parse(readFileSync(store + "/jobs.json", "utf8"));
  const job = state().jobs[0];
  assert.equal(job.status, "review");
  assert.equal(job.team[0].provider, "local-" + modelPort);
  assert.equal(job.evidence[0].tool, "project");
  assert.match(job.answer, /pixel-crew/);
  await zh.click("[data-a=accept]");
  await zh.waitForSelector("[data-a=accept]", { state: "detached" });
  assert.equal(state().jobs[0].status, "complete");
  assert.deepEqual(calls, [
    "/v1/models",
    "/v1/models",
    "/v1/chat/completions",
    "/v1/chat/completions",
  ]);
  const before = state().staff;
  const en = await browser.newPage({
    locale: "en-US",
    viewport: { width: 360, height: 740 },
  });
  en.setDefaultTimeout(8000);
  en.on("pageerror", (e) => errors.push(e.message));
  await en.goto(url);
  await en.click("#new");
  await en.click("dialog [data-a=custom]");
  await en.selectOption("#strategy", "solo");
  await en.selectOption("#picks select", "staff-0");
  await en.fill("#dispatch textarea", "Use the project receipt.");
  await en.check("#useTools");
  await en.getByRole("button", { name: /Change model/ }).click();
  assert.equal(await en.inputValue("[name=port]"), modelPort);
  await en.click("#loadModels");
  await en.selectOption("#localChoice", "<other>");
  assert(
    await en
      .locator("dialog:has(> #orderModel)")
      .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
  );
  await en.click("#probe");
  await en.waitForSelector("#routeState.ok");
  await en.click("#orderModel .primary");
  assert.match(await en.innerText(".routeCard"), /This job only/);
  assert.equal(state().jobs.length, 1);
  const sent = en.waitForRequest(
    (r) => r.method() === "POST" && r.postDataJSON().action === "add",
  );
  await en.click("#dispatch .primary");
  const order = (await sent).postDataJSON();
  await en.waitForSelector("[data-a=accept]");
  const original = state().jobs[1];
  assert.deepEqual(original.team[0].route, {
    provider: "local-" + modelPort,
    model: "<other>",
  });
  assert.match(
    await en.textContent("dialog details[data-section=team]"),
    /This job only/,
  );
  const post = async (data) =>
    (
      await fetch(url + "/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      })
    ).status;
  assert.equal(await post(order), 200);
  const { route, ...pick } = order.team[0];
  assert.equal(await post({ ...order, team: [pick] }), 409);
  const again = { ...order, requestId: crypto.randomUUID() };
  for (const change of [
    { provider: "missing" },
    { model: " " },
    { model: "-bad" },
    { model: "x".repeat(161) },
    { provider: "local-65536" },
    { url: "unused" },
  ]) {
    assert.equal(
      await post({
        ...again,
        team: [{ ...pick, route: { ...route, ...change } }],
      }),
      400,
    );
  }
  assert.equal(
    await post({
      ...again,
      parent: original.id,
      feedback: "Revise",
      team: [pick],
    }),
    409,
  );
  assert.equal(state().jobs.length, 2);
  await en.click("[data-a=revise]");
  await en.fill("#revision textarea", "Include the version");
  await en.click("#revision .primary");
  await en.waitForSelector("[data-a=accept]");
  assert.equal(state().jobs[2].parent, original.id);
  assert.deepEqual(state().jobs[2].team[0].route, route);
  await en.click("[data-a=accept]");
  await en.waitForSelector("[data-a=accept]", { state: "detached" });
  assert.equal(state().jobs[2].status, "complete");
  assert.deepEqual(state().staff, before);
  assert.equal(calls.length, 8);
  assert.deepEqual(errors, []);
});

test("Snapshot draft sends only the edited goal and employee context to one local model", async (t) => {
  const prompts = [];
  const port = await listen(t, async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    prompts.push(JSON.parse(raw).messages[0].content);
    res.end(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                text: "Review the script definitions.",
              }),
            },
          },
        ],
      }),
    );
  });
  const dir = mkdtempSync(tmpdir() + "/handoff-");
  // A previous installation passed its check. The current one has no CLI.
  writeFileSync(
    dir + "/checks.json",
    JSON.stringify({
      codex: { ok: true, time: Date.now() - 60000, modelId: "", ms: 100 },
    }),
  );
  const url = "http://127.0.0.1:" + (45000 + (process.pid % 2000));
  const app = spawn(
    process.execPath,
    ["cli.mjs", "--port", url.split(":").at(-1), "--data", dir],
    {
      env: { HOME: dir, USERPROFILE: dir, PATH: dir },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  t.after(async () => {
    if (app.exitCode === null && !app.signalCode) {
      const stopped = once(app, "exit");
      app.kill();
      await stopped;
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  await once(app.stdout, "data");
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const p = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 390, height: 850 },
  });
  p.setDefaultTimeout(8000);
  const api = async () => await (await fetch(url + "/api")).json();
  await p.goto(url);
  await p.click("#current [data-a=flowdaily]");
  await p.click("[data-a=rundaily]");
  await p.click("[data-a=accept]");
  await p.waitForSelector("#columns .briefCard");
  const before = await api();
  await p.click("#columns .briefCard");
  assert.match(await p.innerText("#estimate"), /1 次/);
  const draft = p.locator("#dispatch textarea");
  assert.match(await draft.inputValue(), /^全部脚本名/);
  await draft.fill("Use only the approved name start.");
  assert.match(await p.innerText("#reviewInputs.warn"), /未找到 codex/);
  assert.match(await p.innerText(".routeCard .warn"), /未找到 codex.*上次实测/);
  assert.doesNotMatch(await p.innerText(".routeCard"), /校验通过/);
  assert.equal(await p.innerText(".routeHint code"), "codex --version");
  await p.click(".changeModel");
  await p.click("#orderModel .tryLocal");
  assert.equal(await p.inputValue("[name=provider]"), "local");
  await p.click("#dismissModel");
  assert.equal(await draft.inputValue(), "Use only the approved name start.");
  assert.deepEqual((await api()).checks, before.checks);
  assert.equal((await api()).jobs.length, before.jobs.length);
  await p.click(".probeRoute");
  await p.waitForSelector(".routeCard small.no");
  assert.equal(await p.innerText(".routeHint code"), "codex --version");
  assert.equal((await api()).jobs.length, before.jobs.length);
  await p.click(".changeModel");
  assert.equal(await p.innerText("#routeState code"), "codex --version");
  await p.click("#orderModel .tryLocal");
  assert.equal(await p.inputValue("[name=provider]"), "local");
  assert.equal(await draft.inputValue(), "Use only the approved name start.");
  await p.fill("[name=port]", port);
  await p.fill("[name=model]", "small");
  await p.click("#orderModel .primary");
  assert.equal(await p.locator("#reviewInputs.warn").count(), 0);
  assert.match(await p.innerText("#reviewInputs"), /核对模型与输入/);
  assert.deepEqual(prompts, []);
  await p.click("#dispatch .primary");
  await p.waitForSelector("[data-a=accept]");
  const after = await api();
  const job = after.jobs[1];
  assert.equal(job.status, "review");
  assert.equal(job.team.length, 1);
  assert.equal(job.calls.length, 1);
  assert.deepEqual(job.evidence, []);
  assert.deepEqual(job.team[0].skills, []);
  assert.equal(job.useTools, false);
  assert.deepEqual(after.staff, before.staff);
  assert.deepEqual(after.jobs[0], before.jobs[0]);
  assert.equal(prompts.length, 1);
  assert.match(prompts[0], /Use only the approved name start/);
  assert.doesNotMatch(
    prompts[0],
    /toolReceipts|lucide-static|node server|全部脚本名|pixel-crew|package.json/,
  );
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("#columns .briefCard").count(), 0);
  await p.click("#new");
  assert.equal(await p.locator("dialog .briefCard").count(), 1);
});
