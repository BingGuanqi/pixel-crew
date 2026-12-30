import {
  localManifest,
  compareApproved,
  changeReport,
  latestApproval,
  nextApprovalOrder,
  approvedScripts,
  approvalConflict,
} from "./lib/manifest.mjs";
import { actionsOverview, githubFeed } from "./lib/github.mjs";
import { sessionsPage } from "./lib/sessions.mjs";
import { requireRuntime } from "./lib/runtime.mjs";
import { probe, recordProbe } from "./lib/probes.mjs";
import { dueOrder, reviewStamp } from "./public/planning.js";
import { organize, repair, validRoute } from "./lib/departments.mjs";
import { reconcile, assignable, followPoint } from "./lib/duties.mjs";
import {
  toolNames,
  defaults,
  execute,
  usesCollection,
} from "./skills/crew-audit/tools.mjs";
import { ask } from "./lib/inference.mjs";
import {
  initial,
  discover,
  publicCatalog,
  validateModel,
  validateAgent,
  resolveProvider,
  listLocalModels,
} from "./lib/staff.mjs";
import {
  snapshot,
  github,
  feed,
  refresh,
  report,
  workflows,
  missingSources,
  readProject,
} from "./lib/personal.mjs";
import http from "node:http";
import { once } from "node:events";

import { randomUUID } from "node:crypto";
import {
  mkdirSync,
  existsSync,
  statSync,
  readFileSync,
  writeFileSync,
  renameSync,
} from "node:fs";
import { fileURLToPath } from "node:url";
import officePackage from "./package.json" with { type: "json" };
import icons from "./lib/icons.json" with { type: "json" };
requireRuntime();
const { DatabaseSync } = await import("node:sqlite");
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const lookups = feed ?? githubFeed();
const port = Number(process.env.PORT || 4321),
  host = "127.0.0.1:" + port;
// Claim the actual socket before opening the dispatcher or recovering jobs.
// The request handler is attached synchronously before yielding again.
const office = http.createServer().listen(port, "127.0.0.1");
try {
  await once(office, "listening");
} catch (error) {
  if (error.code !== "EADDRINUSE") throw error;
  const other = port === 4322 ? 4323 : 4322;
  console.error(
    `Port ${port} is busy. Try --port ${other} with the CLI or set PORT=${other} for npm start. No office data changed.\n` +
      `端口 ${port} 已占用。请在启动命令后加 --port ${other}，使用 npm start 时可设置环境变量 PORT=${other}。办公室数据未更改。`,
  );
  process.exit(1);
}
const dir = process.env.CREW_DATA || ".data";
mkdirSync(dir, { recursive: true, mode: 0o700 });
// Acquire a process-scoped SQLite lock before loading or recovering any jobs.
// It contains no job data. The OS releases it even after a forced exit.
const instance = new DatabaseSync(dir + "/dispatcher.sqlite");
try {
  instance.exec("BEGIN IMMEDIATE");
} catch (e) {
  if (e.errcode !== 5) throw e;
  console.error(
    "Data directory in use. Stop the other office or choose another data directory. / 该数据目录已有调度服务运行，请先退出原服务。",
  );
  process.exit(1);
}
process.once("exit", () => instance.close());
const file = dir + "/jobs.json";
let state = existsSync(file)
  ? JSON.parse(readFileSync(file))
  : { jobs: [], paused: false };
const { jobs } = state;
state.seen ??= {};
state.staff ??= initial.slice();
let catalog = discover(dir);
const boot = randomUUID();
// One outstanding decision per snapshot. Only an opaque confirmation ID
// crosses the API. Never save the live file or its comparison to jobs.json.
const pendingApprovals = new WeakMap();
// If the workspace changed since collection, hide its stale draft until
// the next collection (or successful matching read).
let unverifiedSnapshot;
async function checkApproval(job, confirmation) {
  const current = await readProject().then(
    ({ manifest }) => manifest,
    () => null,
  );
  if (job.status !== "review") return { error: "操作无效，请刷新后重试" };
  const mismatch =
    !current || current.project !== snapshot[localManifest]?.project;
  if (mismatch !== (unverifiedSnapshot === snapshot)) {
    unverifiedSnapshot = mismatch ? snapshot : undefined;
    changes++;
  }
  const conflict = approvalConflict(job, current, jobs);
  const checkedAt = Date.now();
  if (conflict) {
    // A second edit can change a value while leaving the list of affected
    // keys identical. Bind the confirmation to the actual declarations.
    const signature = JSON.stringify([current, conflict.replaced?.id]);
    let prior = pendingApprovals.get(job);
    if (prior?.signature !== signature) {
      prior = { signature, id: randomUUID() };
      pendingApprovals.set(job, prior);
    }
    if (confirmation !== prior.id)
      return {
        error: "snapshotConflict",
        conflict: { ...conflict, checkedAt, confirmation: prior.id },
      };
  }
  pendingApprovals.delete(job);
  return { checkedAt, override: conflict?.reason };
}
let generation = 1,
  changes = 0;
function etag() {
  const check = statSync(dir + "/checks.json", { throwIfNoEntry: false });
  return (
    '"' +
    [
      boot,
      generation,
      changes,
      snapshot.time,
      Number(!!snapshot.error),
      check?.mtimeMs,
      check?.size,
    ].join("-") +
    '"'
  );
}

state.receipts ??= {};
state.owners ??= {};
state.follow ??= {};
function samePick(a, b) {
  return (
    a.id === b.id &&
    a.revision === b.revision &&
    a.route?.provider === b.route?.provider &&
    a.route?.model === b.route?.model
  );
}
function member(a) {
  const channel = resolveProvider(catalog, a.provider);
  if (!channel) throw Error();
  return {
    ...a,
    channel: channel.label,
    skillNames: a.skills.map((k) => catalog.skills.get(k).name),
  };
}
function dispatch(agent, r, receipt) {
  const now = Date.now();
  let worker;
  try {
    worker = member(agent);
  } catch {
    worker = { ...agent, channel: "不可用", skillNames: [] };
  }
  jobs.push({
    id: randomUUID(),
    created: now,
    at: now,
    team: [worker],
    goal:
      "自动跟进「" +
      r.title +
      "」。核对本次调度、执行结果、通知与待办，明确证据缺口，不重新触发。",
    sourceId: r.id,
    sourceStamp: r.runId ? reviewStamp(r) : undefined,
    automatic: true,
    useTools: true,
    evidence: receipt.results.map((x) => ({
      ...x,
      agent: agent.name,
      i: 0,
      time: receipt.time,
    })),
    events: [{ i: 0, msg: "检测到新的源记录，已保存本次工具回执", time: now }],
    status: "queued",
    busy: [],
    done: [],
  });
}
for (const a of state.staff)
  a.tools ??=
    github && a.id === "staff-4"
      ? []
      : defaults[initial.findIndex((x) => x.id === a.id)] || [];
if (organize(state)) save();
let synchronizing;
function sync() {
  if (!synchronizing)
    synchronizing = refresh()
      .then((data) => reconcile(state, data, save, dispatch))
      .finally(() => (synchronizing = null));
  return synchronizing;
}
sync();
setInterval(sync, 60000);
function checks() {
  try {
    return JSON.parse(readFileSync(dir + "/checks.json", "utf8"));
  } catch {
    return {};
  }
}
function payload() {
  const approval =
    unverifiedSnapshot !== snapshot &&
    snapshot[localManifest] &&
    latestApproval(snapshot[localManifest], jobs);
  return {
    ...state,
    jobs: jobs.map(({ manifest, ...job }) => job),
    lastProjectApproval: approval?.acceptedAt,
    approvedScripts: approvedScripts(approval),
    workflows,
    toolNames,
    checks: checks(),
    checking: testing?.progress,
    generation: boot + "-" + generation,
    officeVersion: officePackage.version,
    version: snapshot.time,
    warning: snapshot.error,
  };
}
function save() {
  writeFileSync(file + ".tmp", JSON.stringify(state), { mode: 0o600 });
  renameSync(file + ".tmp", file);
  changes++;
}
function log(j, i, msg) {
  j.events.unshift({ i, msg, time: Date.now() });
  save();
}
for (const j of jobs)
  if (j.status === "queued" && !j.workflow && !j.team) {
    j.status = "failed";
    log(j, 1, "旧任务缺少员工配置，请重新派单");
  } else if (j.status === "running") {
    j.status = "failed";
    j.busy = [];
    log(j, 1, "服务中断，请检查后重试");
  }
let active, testing;
for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () => {
    active?.abort();
    testing?.controller.abort();
    process.exit(0);
  });
async function run(j) {
  const ctl = (active = new AbortController());
  j.status = "running";
  j.startedAt = Date.now();
  // Take one fresh collection per job, even for parallel workers and revisions.
  let captured;
  const collection = () => (captured ??= refresh());
  async function step(i, label, key, prompt, keys = ["text"]) {
    j.busy.push(i);
    log(j, i, j.team[i].name + " · " + label);
    let res;
    try {
      if (
        j.useTools &&
        !j.evidence.some((e) => e.i === i && e.tool !== "source")
      ) {
        const agent = j.team[i];
        for (const tool of agent.tools) {
          const started = Date.now();
          log(j, i, "调用 " + toolNames[tool]);
          let value, data;
          try {
            if (usesCollection(tool)) data = await collection();
            value = await execute(tool, ctl.signal, data, j.language);
          } catch {
            throw Error(toolNames[tool] + " 执行失败，已停止交付");
          }
          ctl.signal.throwIfAborted();
          j.evidence.push({
            i,
            agent: agent.name,
            tool,
            started,
            collectedAt: data?.time,
            time: Date.now(),
            value,
          });
          log(j, i, toolNames[tool] + " · 已回读");
        }
      }
      const start = Date.now();
      log(
        j,
        i,
        "请求 " + j.team[i].channel + " / " + (j.team[i].model || "默认模型"),
      );
      res = await ask(j, i, prompt, keys, { catalog, signal: ctl.signal, dir });
      ctl.signal.throwIfAborted();
      j.calls ??= [];
      j.calls.push({
        i,
        start,
        end: Date.now(),
        channel: j.team[i].channel,
        model: j.team[i].model || "默认模型",
      });
    } catch (err) {
      const reason =
        err instanceof SyntaxError ? "模型响应无法解析" : err.message;
      throw Object.assign(new Error(reason), { step: i });
    }
    ctl.signal.throwIfAborted();
    j[key] = keys[0] === "text" ? res.text : res;
    j.busy = j.busy.filter((n) => n !== i);
    j.done.push(i);
    log(j, i, label + " · 已返回");
  }
  try {
    if (j.automatic) {
      const rule = state.follow[j.sourceId];
      if (
        !rule ||
        rule.owner !== j.team[0].id ||
        rule.revision !== j.team[0].revision
      )
        throw Error("自动跟进已关闭或岗位发生变更，停止调用");
    }
    if (j.sourceId && !j.automatic && !j.sourceStamp) {
      // A legacy queued GitHub review has no verifiable attempt identity.
      if (github) throw Error("构建记录已变化，请重新选择运行记录");
      j.busy = [0];
      log(j, 0, "回读原计划，不重新触发");
      const data = await collection();
      ctl.signal.throwIfAborted();
      const r = data.items.find((r) => r.id === j.sourceId);
      if (data.error || !r) throw Error("无法核对源计划");
      j.evidence.push({
        i: 0,
        agent: j.team[0].name,
        tool: "source",
        collectedAt: data.time,
        time: Date.now(),
        value: {
          title: r.title,
          status: r.status,
          source: r.source,
          latest: r.time ? new Date(r.time).toISOString() : null,
          notification: r.delivery || "未记录",
          schedule: r.summary,
        },
      });
      j.busy = [];
    }
    if (j.workflow) {
      j.busy = [0];
      log(j, 0, "读取最新本机记录");
      const data = await collection();
      ctl.signal.throwIfAborted();
      if (data.error || !data.sources.some((s) => s[2]))
        throw Error("本机采集失败，请核对来源");
      j.done = [0, 1];
      j.busy = [];
      log(j, 1, "已分类，正在核对执行和回执");
      let result = report(data, j.workflow, j.language);
      const missing = missingSources(data, j.workflow);
      if (github && j.workflow === "ops" && !missing.length)
        j.actionsOverview = actionsOverview(data);
      if (j.workflow === "daily" && !missing.length && data[localManifest]) {
        j.manifest = data[localManifest];
        j.comparison = compareApproved(j.manifest, jobs);
        result += "\n\n" + changeReport(j.comparison, j.language);
      }
      j.review = {
        pass: !missing.length,
        notes: missing.length
          ? "以下来源缺失：" + missing.join("、")
          : "已核对采集状态，业务结果仍需人工确认。",
        result,
      };
      j.status = "review";
      j.done = [0, 1, 2, 3, 4];
      log(j, 4, "本地工作单已生成，待确认");
      return;
    }
    if (j.department) {
      const workers = j.team.slice(1);
      const keys = workers.map((_, k) => "part" + (k + 1));
      const roster = workers
        .map((a, k) => keys[k] + " 分配给 " + a.name + "（" + a.role + "）")
        .join("，");
      await step(
        0,
        "组长分工",
        "division",
        "作为" +
          j.department.name +
          "组长，按岗位分配互补的工作并规定各自验收标准。" +
          roster,
        keys,
      );

      for (let round = 0; round < 2; round++) {
        await Promise.all(
          workers.map((a, k) =>
            step(
              k + 1,
              round ? "按组长意见修订" : "执行组长分工",
              keys[k],
              "只执行负责的部分：" + j.division[keys[k]] + "。给出证据与结论。",
            ),
          ),
        );
        await step(
          0,
          "组长复核汇总",
          "review",
          "作为部门组长，检查各成员成果和工具回执。pass 表示是否满足目标，notes 写明问题或通过依据，result 汇总成一份给总经理的最终交付。",
          ["pass", "notes", "result"],
        );
        if (j.review.pass) break;
        log(j, 0, j.review.notes);
      }
      j.status = "review";
      log(
        j,
        0,
        j.review.pass
          ? "组长已交付，等待总经理审批"
          : "组长复核仍有问题，请总经理决策",
      );
      return;
    }
    if (j.team.length === 1) {
      await step(
        0,
        "独立办理",
        "answer",
        "独立完成总经理交办的目标，直接给出可用成果，列出依据和未验证项。",
      );
      j.review = {
        notes: "员工独立交付，尚未经其他员工复核。",
        result: j.answer,
      };
      j.status = "review";
      log(j, 0, j.team[0].name + " 已提交，等待总经理审批");
      return;
    }
    await step(
      0,
      "梳理需求",
      "brief",
      "概括目标、约束、可验证的验收标准，200字以内。",
    );
    await step(
      1,
      "拆分任务",
      "plan",
      "质量主管独立汇总工具回执等复核阶段才有的证据，不得要求 A 或 B 提前获取。依据员工可见的工具分工，拆成两个可独立产出、拼在一起可完整交付的任务，分别写入 a 和 b。A 岗位：" +
        j.team[2].role +
        "，B 岗位：" +
        j.team[3].role +
        "。",
      ["a", "b"],
    );
    for (let n = 0; n < 2; n++) {
      j.done = [0, 1];
      await Promise.all(
        ["a", "b"].map((k, index) =>
          step(
            index + 2,
            n ? "根据反馈修订" : "并行执行",
            k,
            "完成 plan." + k + "，直接给出完整成果。若有反馈，重新生成修订版。",
          ),
        ),
      );
      await step(
        4,
        "独立验收",
        "review",
        "以全部回执汇总最终交付，A、B 只需完成分配的部分，质量主管的回执无需在 A 或 B 中重复。按原目标独立检查两份文本，pass 表示是否符合，notes 写明依据和不足，result 合并为可直接使用的最终完整交付物。",
        ["pass", "notes", "result"],
      );
      if (j.review.pass) break;
      log(j, 4, j.review.notes);
    }
    j.status = "review";
    log(
      j,
      4,
      j.review.pass ? "文本检查通过，等待确认" : "仍有问题，等待人工判断",
    );
  } catch (e) {
    if (!ctl.signal.aborted) {
      ctl.abort();
      j.status = "failed";
      log(j, e.step ?? 1, e.message);
    }
  } finally {
    j.finishedAt = Date.now();
    if (j.status === "review") j.deliveredAt = j.finishedAt;
    j.busy = [];
    active = null;
    save();
    pump();
  }
}
function pump() {
  if (active || state.paused) return;
  const now = Date.now();
  const next = jobs
    .filter((j) => j.status === "queued" && j.at <= now)
    .sort(dueOrder)[0];
  if (next) run(next);
}
setInterval(pump, 1000);
office
  .on("request", async (req, res) => {
    function send(code, data, type = "application/json") {
      res.writeHead(code, {
        "Content-Type": type + "; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(type === "application/json" ? JSON.stringify(data) : data);
    }
    const path = req.url;
    if (
      req.headers.host !== host ||
      (req.headers.origin && req.headers.origin !== "http://" + host) ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return send(403, {});
    try {
      if (req.method === "GET") {
        if (path === "/sessions.html")
          return send(200, sessionsPage(), "text/html");
        if (path === "/catalog") return send(200, publicCatalog(catalog));
        if (path === "/api") {
          const tag = etag();
          res.setHeader("ETag", tag);
          if (req.headers["if-none-match"] === tag) {
            res.writeHead(304, { "Cache-Control": "no-store" });
            return res.end();
          }
          return send(200, payload());
        }
        if (path === "/snapshot") return send(200, snapshot);

        if (Object.hasOwn(icons, path))
          return send(200, icons[path], "image/svg+xml");
        const name = path === "/" ? "/index.html" : path;
        if (
          [
            "/index.html",
            "/guide.html",
            "/app.js",
            "/attempt.js",
            "/issue.js",
            "/run.js",
            "/i18n.js",
            "/planning.js",
            "/plans.js",
            "/dispatch.js",
            "/revision.js",
            "/timing.js",
            "/replay.js",
            "/art.js",
            "/office.js",
            "/monitor.js",
            "/office.css",
            "/style.css",
          ].includes(name)
        )
          return send(
            200,
            readFileSync("public" + name),
            name.endsWith("js")
              ? "text/javascript"
              : name.endsWith("css")
                ? "text/css"
                : "text/html",
          );
      }
      if (
        req.method !== "POST" ||
        path !== "/api" ||
        req.headers["content-type"] !== "application/json"
      )
        return send(404, {});
      req.setEncoding("utf8");
      let body = "";
      for await (const b of req) {
        body += b;
        if (body.length > 30000) throw Error();
      }
      const {
        action,
        confirmation,
        provider,
        model,
        requestId,
        language,
        paused,
        priorOwner,
        seenStamp,
        markSeen,
        id,
        goal,
        at,
        workflow,
        employee,
        team,
        revision,
        owner,
        useTools,
        sourceId,
        sourceStamp,
        feedback,
        parent,
        department,
      } = JSON.parse(body);
      if (action === "lookupRun") {
        try {
          return send(200, await lookups.lookup(id));
        } catch {
          return send(502, { error: "unavailable" });
        }
      }
      if (action === "inspectAttempt" && github) {
        const row = snapshot.items.find((r) => r.id === id && r.runId);
        if (!row || reviewStamp(row) !== sourceStamp)
          return send(409, { error: "changed" });
        try {
          return send(200, await feed.inspect(row));
        } catch {
          return send(502, { error: "unavailable" });
        }
      }
      if (action === "localModels") {
        const p = resolveProvider(catalog, provider);
        return send(200, await listLocalModels(p));
      }
      if (action === "probe") {
        const p = resolveProvider(catalog, provider);
        if (!p || typeof model !== "string") throw Error();
        if (testing)
          return send(409, { error: "已有线路正在验证，请稍后再试" });
        testing = {
          controller: new AbortController(),
          progress: { provider, model: model.trim(), started: Date.now() },
        };
        changes++;
        try {
          const record = await probe(catalog, dir, p, model.trim(), {
            stop: testing.controller.signal,
            onProgress(update) {
              Object.assign(testing.progress, update);
              changes++;
            },
          });
          const latest = recordProbe(dir, provider, record);
          return send(200, { latest });
        } finally {
          testing = undefined;
          changes++;
        }
      }
      if (action === "follow" || action === "unfollow") {
        const row = snapshot.items.find(
          (r) => r.id === id && r.group === "自动化",
        );
        const agent = state.staff.find((a) => a.id === state.owners[id]);
        if (!row || agent?.id !== owner || agent.revision !== revision)
          throw Error();
        if (action === "follow") {
          if (!row.enabled || snapshot.error || row.live || row.inProgress)
            throw Error();
          member(agent);
          state.follow[id] ??= { owner, revision, ...followPoint(row) };
        } else delete state.follow[id];
        save();
        return send(200, payload());
      }
      if (action === "lead") {
        const d = state.departments.find((x) => x.id === department);
        if (
          !d ||
          !state.staff.some((a) => a.id === id && a.department === department)
        )
          throw Error();
        d.lead = id;
        save();
        return send(200, payload());
      }
      if (action === "transfer") {
        const row = snapshot.items.find((r) => assignable(r) && r.id === id);
        if (!row || !state.staff.some((a) => a.id === owner)) throw Error();
        if (priorOwner !== undefined && state.owners[id] !== priorOwner)
          return send(409, { error: "任务负责人已变化，请重新打开核对" });
        if (state.owners[id] !== owner) delete state.follow[id];
        state.owners[id] = owner;
        save();
        await sync();
        return send(200, payload());
      }
      if (action === "saveStaff" || action === "removeStaff") {
        const prior = state.staff.find((a) => a.id === id);
        if (id && (!prior || prior.revision !== revision))
          return send(409, { error: "员工资料已更新，请重新打开" });
        if (action === "removeStaff") {
          if (!prior) throw Error();
          const replacement =
            state.staff.find(
              (a) =>
                a !== prior &&
                a.department === prior.department &&
                a.role === prior.role,
            ) ||
            state.staff.find(
              (a) => a !== prior && a.department === prior.department,
            ) ||
            state.staff.find((a) => a !== prior && a.id === "staff-1") ||
            state.staff.find((a) => a !== prior);
          if (!replacement && Object.values(state.owners).includes(id))
            return send(400, { error: "还有在管计划，请先招聘接替员工" });
          for (const key of Object.keys(state.owners))
            if (state.owners[key] === id) state.owners[key] = replacement.id;
          state.staff = state.staff.filter((a) => a !== prior);
        } else {
          const agent = validateAgent(employee, catalog, prior);
          agent.department = employee.department || prior?.department || "ops";
          if (!state.departments.some((d) => d.id === agent.department))
            throw Error();
          if (
            employee.autoName &&
            state.staff.some(
              (a) =>
                a !== prior && (a.name === agent.name || a.role === agent.role),
            )
          ) {
            for (let n = 0; n < 1000; n++) {
              const name =
                agent.role.slice(0, 19) +
                " " +
                (n < 26 ? String.fromCharCode(65 + n) : n + 1);
              if (!state.staff.some((a) => a !== prior && a.name === name)) {
                agent.name = name;
                break;
              }
            }
          }
          if (prior && (prior.revision === 1 || prior.customFields))
            agent.customFields = ["name", "role", "instructions"].filter(
              (key) =>
                prior.customFields?.includes(key) || prior[key] !== agent[key],
            );
          const tools = employee.tools ?? prior?.tools ?? [];
          if (
            !Array.isArray(tools) ||
            tools.some(
              (t) => typeof t !== "string" || !Object.hasOwn(toolNames, t),
            )
          )
            throw Error();
          agent.tools = [...new Set(tools)];
          if (state.staff.some((a) => a !== prior && a.name === agent.name))
            return send(400, { error: "员工名称重复，请改名" });
          if (prior) state.staff[state.staff.indexOf(prior)] = agent;
          else state.staff.push(agent);
        }
        repair(state);
        if (prior)
          for (const [key, rule] of Object.entries(state.follow))
            if (rule.owner === prior.id) delete state.follow[key];
        save();
        await sync();
        return send(200, payload());
      }
      const j = jobs.find((t) => t.id === id);
      if (action === "refresh") {
        catalog = discover(dir);
        generation++;
        await sync();
        return send(200, payload());
      }
      if (action === "seen") {
        const row = snapshot.items.find((r) => r.id === id);
        if (!row || row.time !== at) throw Error();
        const stamp = reviewStamp(row);
        if (seenStamp !== undefined && seenStamp !== stamp)
          return send(409, { error: "记录已更新，请重新打开后核对" });
        if (
          typeof markSeen === "boolean" ? !markSeen : state.seen[id] === stamp
        )
          delete state.seen[id];
        else state.seen[id] = stamp;
        save();
        return send(200, payload());
      }
      if (workflow && !Object.hasOwn(workflows, workflow)) throw Error();
      if (
        action === "add" &&
        typeof goal === "string" &&
        goal.trim() &&
        goal.length <= 4000 &&
        Number.isFinite(at)
      ) {
        // Model overrides are per employee, never a patch to the roster.
        if (Array.isArray(team)) {
          for (const pick of team) {
            if (!pick || typeof pick !== "object") throw Error();
            if (pick.route === undefined) continue;
            try {
              if (
                workflow ||
                Object.keys(pick.route).some(
                  (key) => !["provider", "model"].includes(key),
                )
              )
                throw Error();
              pick.route = validateModel(pick.route, catalog);
            } catch {
              return send(400, {
                error: "本单模型不可用，请重新选择通道和模型。",
              });
            }
          }
        }
        if (requestId !== undefined) {
          if (
            typeof requestId !== "string" ||
            !/^[0-9a-f-]{36}$/i.test(requestId)
          )
            throw Error();
          const previous = jobs.find((x) => x.requestId === requestId);
          if (previous) {
            const sameTeam =
              (!team && !previous.team.some((a) => a.route)) ||
              (Array.isArray(team) &&
                team.length === previous.team.length &&
                team.every((a, i) => samePick(a, previous.team[i])));
            if (
              !sameTeam ||
              previous.goal !==
                (workflow ? workflows[workflow] : goal.trim()) ||
              previous.workflow !== workflow ||
              previous.at !== at ||
              previous.parent !== parent ||
              previous.feedback !== feedback ||
              previous.sourceId !== sourceId ||
              previous.sourceStamp !== sourceStamp ||
              previous.department?.id !== department ||
              previous.useTools !== (!!useTools && !workflow)
            )
              return send(409, {
                error:
                  "这张工单已提交，请在任务记录中查看原单。变更内容请重新派发。",
              });
            return send(200, payload());
          }
        }
        const picks = workflow
          ? []
          : (team ??
            state.staff
              .slice(0, 5)
              .map((a) => ({ id: a.id, revision: a.revision })));
        const dept =
          department && state.departments.find((d) => d.id === department);
        if (
          department &&
          (workflow ||
            !Array.isArray(team) ||
            !validRoute(state, department, picks))
        )
          return send(409, { error: "部门或组长已变更，请重新安排" });
        if (
          !Array.isArray(picks) ||
          (!workflow && !department && ![1, 5].includes(picks.length)) ||
          new Set(picks.map((x) => x.id)).size !== picks.length
        )
          return send(400, { error: "请选择一位员工或五位不同的协作员工" });
        for (const pick of picks)
          if (
            !state.staff.some(
              (a) => a.id === pick.id && a.revision === pick.revision,
            )
          )
            return send(409, { error: "员工资料已变更，请重新派单" });
        const old = parent && jobs.find((x) => x.id === parent);
        const sourceRow =
          sourceId &&
          snapshot.items.find((r) => r.id === sourceId && assignable(r));
        if (
          sourceId &&
          (!useTools ||
            (!sourceRow && !(github && old?.sourceStamp)) ||
            (!department && picks.length !== 1) ||
            !picks.some((a) => a.id === state.owners[sourceId]))
        )
          return send(409, { error: "负责人已改变，请重新派单" });
        if (
          parent &&
          (!old ||
            old.status !== "review" ||
            !feedback?.trim() ||
            old.workflow ||
            old.sourceId !== sourceId ||
            old.department?.id !== department ||
            old.team.length !== picks.length ||
            old.team.some((a, i) => !samePick(a, picks[i])))
        )
          return send(409, { error: "原任务或员工配置已变更，请重新派单" });
        // The inbox key represents a workflow group, not an immutable run.
        // Pin the selected receipt before the queue can advance to a retry.
        const evidence = [];
        if (github && sourceId) {
          const row = sourceRow;
          const original = old?.evidence.find((e) => e.tool === "source");
          if (
            !sourceStamp ||
            (old
              ? !original || old.sourceStamp !== sourceStamp
              : !row?.runId || reviewStamp(row) !== sourceStamp)
          )
            return send(409, { error: "构建记录已变化，请重新选择运行记录" });
          evidence.push(
            original || {
              i: 0,
              agent: state.staff.find((a) => a.id === picks[0].id).name,
              tool: "source",
              collectedAt: snapshot.checked,
              time: Date.now(),
              value: {
                source: row.source,
                title: row.title,
                status: row.status,
                attempt: row.attempt,
                latest: new Date(row.time).toISOString(),
                schedule: row.summary,
              },
            },
          );
        } else if (sourceStamp !== undefined) throw Error();
        const task = {
          language: language === "en" ? "en" : "zh",
          requestId,
          department: dept ? { ...dept } : undefined,
          useTools: !!useTools && !workflow,
          sourceId,
          sourceStamp,
          evidence,
          parent,
          feedback: parent ? feedback.slice(0, 1000) : undefined,
          previous: old?.review?.result?.slice(0, 8000),
          team: picks.map(({ id, route }) => {
            const employee = state.staff.find((a) => a.id === id);
            return member(route ? { ...employee, ...route, route } : employee);
          }),
          id: randomUUID(),
          goal: workflow ? workflows[workflow] : goal.trim(),
          workflow,
          at,
          created: Date.now(),
          events: [],
          status: "queued",
          busy: [],
          done: [],
        };
        if (old) {
          old.status = "returned";
          old.rework = task.id;
          old.events.unshift({
            i: 5,
            msg: "退回修改：" + task.feedback,
            time: Date.now(),
          });
        }
        jobs.push(task);
        log(task, 0, "已加入调度队列");
      } else if (action === "nudge") {
        const index = j?.team?.findIndex((a) => a.id === owner) ?? -1;
        if (index < 0 || !["queued", "running"].includes(j.status))
          return send(409, { error: "该员工的工单已变更，请查看最新状态" });
        j.nudges ??= {};
        if (!j.nudges[owner]) {
          j.nudges[owner] = Date.now();
          j.urgent = true;
          log(
            j,
            index,
            j.status === "queued"
              ? "总经理已催办，到期后优先调度"
              : "总经理已催办，当前调用继续执行",
          );
        }
      } else if (action === "pause")
        state.paused = typeof paused === "boolean" ? paused : !state.paused;
      else if (
        action === "cancel" &&
        ["running", "queued"].includes(j?.status)
      ) {
        if (j.status === "running") active.abort();
        j.status = "cancelled";
        j.busy = [];
        log(j, 1, "任务已取消");
      } else if (action === "accept" && j?.status === "review") {
        if (j.workflow === "daily" && j.manifest) {
          const check = await checkApproval(j, confirmation);
          if (check.error) return send(409, check);
          if (j.status !== "review") throw Error();
          j.approvalCheck = check;
        }
        j.acceptedAt = Date.now();
        if (j.workflow === "daily" && j.manifest)
          j.approvalOrder = nextApprovalOrder(j.manifest, jobs, j.acceptedAt);
        j.status = "complete";
        log(j, 5, "总经理已验收");
      } else throw Error();
      save();
      pump();
      return send(200, payload());
    } catch {
      send(400, { error: "操作无效，请刷新后重试" });
    }
  })
  .on("error", (error) => {
    throw error;
  });
console.log("Pixel Crew http://" + host);
