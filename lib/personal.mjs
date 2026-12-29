import { githubFeed } from "./github.mjs";
import { captureManifest, localManifest } from "./manifest.mjs";
import { readFile, realpath } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

const dir = process.env.CREW_DATA || ".data";
const root = process.env.CREW_PROJECT || ".";
const digest = (s) => createHash("sha256").update(s).digest("hex").slice(0, 24);
export const github = process.env.PIXEL_CREW_GITHUB;
export const feed = github && githubFeed(github);
export const workflows = {
  daily: "项目快照 · 无需模型",
  ops: github ? "GitHub Actions 简报" : "自动化运行简报",
};
export let snapshot = {
  github,
  time: 0,
  sources: [],
  facts: [],
  work: [],
  items: [],
};
const source = github ? "GitHub Actions" : "plans.json";
export function parsePlans(rows, now) {
  if (!Array.isArray(rows)) throw Error();
  const ids = new Set();
  return rows.map((row) => {
    const {
      id,
      title,
      enabled = true,
      summary = "",
      status = "待触发",
      time = 0,
      next = 0,
      inProgress = false,
    } = row;
    if (
      typeof id !== "string" ||
      !id.trim() ||
      ids.has(id) ||
      typeof title !== "string" ||
      !title.trim() ||
      ![status, summary].every((v) => typeof v === "string") ||
      ![enabled, inProgress].every((v) => typeof v === "boolean") ||
      ![time, next].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n < 8.64e15,
      )
    )
      throw Error();
    ids.add(id);
    const overdue = enabled && next > 0 && next < now - 900000;
    return {
      id: digest("plan:" + id),
      title,
      enabled,
      time,
      next: enabled ? next : 0,
      inProgress,
      overdue,
      source,
      group: "自动化",
      i: 1,
      summary,
      detail: summary,
      live: enabled && inProgress,
      status: !enabled
        ? "已暂停"
        : inProgress
          ? "执行中"
          : overdue
            ? "计划已过期"
            : status,
      attention: enabled && (overdue || /failed|error|失败|异常/i.test(status)),
    };
  });
}
async function json(path) {
  const raw = await readFile(path, "utf8");
  if (raw.length > 1e6) throw Object.assign(Error(), { code: "TOO_LARGE" });
  return JSON.parse(raw);
}
export async function readProject() {
  const p = await json(join(root, "package.json"));
  const directory =
    !process.env.CREW_PROJECT && process.env.CREW_BUNDLED_PROJECT === "1"
      ? "pixel-crew:bundled"
      : await realpath(root);
  return { pkg: p, manifest: captureManifest(p, directory) };
}

async function read() {
  const now = Date.now(),
    sources = [],
    items = [],
    facts = [],
    work = [],
    lastSuccess = { ...snapshot.lastSuccess };
  let githubFailure, projectIssue;
  async function collect(name, fn) {
    const t = Date.now();
    try {
      const info = await fn();
      sources.push([name, info, true, Date.now() - t]);
      lastSuccess[name] = now;
    } catch (error) {
      // Only expose a category. A filesystem error or JSON parser message
      // can contain the local path or a fragment of the file.
      if (name === "package.json")
        projectIssue = ["ENOENT", "ENOTDIR"].includes(error.code)
          ? "missing"
          : error.code === "TOO_LARGE"
            ? "large"
            : error instanceof SyntaxError
              ? "json"
              : error.code
                ? "unreadable"
                : "fields";
      if (name === "GitHub Actions" && error.retryAt)
        githubFailure = { reason: error.reason, retryAt: error.retryAt };
      sources.push([
        name,
        name === "GitHub Actions"
          ? "GitHub 读取失败，请检查公开访问权限、网络或限流"
          : "读取失败，请检查文件和字段",
        false,
        Date.now() - t,
      ]);
    }
  }
  let manifest;
  await collect("package.json", async () => {
    const { pkg: p, manifest: current } = await readProject();
    manifest = current;
    const title =
      String(p.name || "Project") + " · " + String(p.version || "—");
    const scripts = Object.keys(p.scripts || {}),
      deps = Object.keys(p.dependencies || {}),
      dev = Object.keys(p.devDependencies || {});
    const summary =
      "运行依赖 " +
      deps.length +
      " · 开发依赖 " +
      dev.length +
      " · 脚本 " +
      scripts.length;
    const detail = [
      "脚本名称",
      ...scripts,
      "运行依赖",
      ...deps,
      "开发依赖",
      ...dev,
    ].join("\n");
    items.push({
      id: digest("package:" + title),
      title,
      source: "package.json",
      group: "研发工作区",
      status: "已读取",
      i: 2,
      time: 0,
      summary,
      detail,
      detailEn: [
        "Scripts",
        ...scripts,
        "Dependencies",
        ...deps,
        "Dev dependencies",
        ...dev,
      ].join("\n"),
      summaryEn:
        "Dependencies " +
        deps.length +
        " · Dev dependencies " +
        dev.length +
        " · Scripts " +
        scripts.length,
    });
    facts.push(title + " · " + summary);
    work.push([title, summary]);
    return title;
  });
  let checked;
  await collect(source, async () => {
    if (feed) {
      const result = await feed();
      checked = result.checked;
      items.push(...result.rows);
      return github + " · " + new Date(checked).toISOString();
    }
    let rows;
    try {
      rows = await json(join(dir, source));
    } catch (e) {
      if (e.code === "ENOENT") return "可选 · 未接入";
      throw e;
    }
    const plans = parsePlans(rows, now);
    items.push(...plans);
    return plans.length + " 项计划";
  });
  if (checked) lastSuccess[source] = checked;
  snapshot = {
    github,
    githubFailure,
    projectSelected: Boolean(process.env.CREW_PROJECT),
    projectIssue,
    checked,
    time: now,
    items,
    sources,
    facts,
    work,
    lastSuccess,
    [localManifest]: manifest,
  };
  return snapshot;
}
let pending;
export function refresh() {
  return (pending ??= read().finally(() => (pending = null)));
}
export function missingSources(s, key) {
  return s.sources
    .filter(
      ([name, , ok]) =>
        !ok && name === (key === "daily" ? "package.json" : source),
    )
    .map(([name]) => name);
}
export function report(data, key, language = "zh") {
  if (github && key === "ops") {
    if (missingSources(data, key).length || !data.checked)
      return language === "en"
        ? "GitHub Actions unavailable"
        : "GitHub Actions 读取失败";
    const rows = data.items.filter((r) => r.source === source);
    const lines = [
      "# GitHub Actions · " + github,
      new Date(data.checked).toISOString(),
      language === "en"
        ? "Up to 50 recent runs. Latest completed and unfinished run per workflow, origin, branch and event."
        : "最近最多 50 次运行，按工作流、来源仓库、分支和事件分别列出最新完成记录与未完成记录。",
    ];
    if (!rows.length)
      lines.push(
        language === "en" ? "No runs returned." : "没有返回运行记录。",
      );
    for (const r of rows)
      lines.push("    " + r.status + " · " + r.title + " · " + r.summary);
    return lines.join("\n\n");
  }
  if (language === "en") {
    const local = key === "daily";
    const lines = [
      local ? "# Project snapshot" : "# Schedule report",
      new Date(data.time).toISOString(),
    ];
    const missing = missingSources(data, key);
    if (missing.length)
      return [...lines, "Unavailable: " + missing.join(", ")].join("\n\n");
    for (const r of data.items.filter(
      (x) => x.source === (local ? "package.json" : source),
    )) {
      lines.push("## " + r.title);
      if (local) lines.push(r.summaryEn, r.detailEn);
      else
        lines.push(
          !r.enabled
            ? "Paused"
            : r.inProgress
              ? "Running"
              : r.overdue
                ? "Overdue"
                : r.status === "待触发"
                  ? "Pending"
                  : r.status,
          r.summary,
        );
    }
    if (lines.length === 2)
      lines.push(
        "No plans connected. Add plans.json in your data directory and refresh.",
      );
    return lines.join("\n\n");
  }
  const lines = ["# " + workflows[key], new Date(data.time).toISOString()];
  const missing = missingSources(data, key);
  if (missing.length)
    return [...lines, "读取失败 · " + missing.join(", ")].join("\n\n");
  for (const row of data.items.filter(
    (x) => x.source === (key === "daily" ? "package.json" : source),
  ))
    lines.push(
      "## " + row.title,
      row.status,
      row.summary,
      row.detail === row.summary ? "" : row.detail,
    );
  if (lines.length === 2)
    lines.push("暂无计划。在数据目录添加 plans.json 后重新采集。");
  return lines.join("\n\n");
}
