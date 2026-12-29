import { ask } from "./inference.mjs";
import { randomBytes } from "node:crypto";
import { writeFileSync, readFileSync, existsSync, renameSync } from "node:fs";

// Share one diagnostic path between the CLI and the employee editor.
export async function probe(catalog, dir, p, model, { onProgress, stop } = {}) {
  if (
    typeof model !== "string" ||
    model.length > 160 ||
    model.startsWith("-") ||
    /[\r\n\0]/.test(model) ||
    (!model && p.url)
  )
    throw Error("请选择有效模型");
  const expected = "PC-" + randomBytes(5).toString("hex");
  const started = Date.now(),
    deadline = AbortSignal.timeout(75000),
    signal = stop ? AbortSignal.any([stop, deadline]) : deadline;
  const record = {
    modelId: model,
    label: p.label,
    model: model || "默认",
    time: started,
    ok: false,
  };
  try {
    const result = await ask(
      {
        probe:
          'Connectivity check only. No tools. Return a JSON object with the single field text equal to "' +
          expected +
          '".',
        team: [{ provider: p.id, skills: [], model }],
      },
      0,
      "",
      ["text"],
      {
        dir,
        catalog,
        signal,
        report(update) {
          if (update.retry) record.retry = update.retry;
          onProgress?.(update);
        },
      },
    );
    record.ok = result.text === expected;
    record.info = record.ok ? "校验码完全匹配" : "返回值不符";
  } catch (e) {
    stop?.throwIfAborted();
    record.info = deadline.aborted
      ? "75 秒超时"
      : e instanceof SyntaxError
        ? "响应并非 JSON"
        : e.cause?.code ||
          e.message?.match(
            /HTTP \d+|退出码 \d+ · [^。]+|模型未返回所需结构|模型输出被截断|通道未返回可读文本|通道返回执行失败|无法启动 (?:codex|claude|CREW_CLI)/,
          )?.[0] ||
          "未通过调用验证";
  }
  record.ms = Date.now() - started;

  return record;
}
export function recordProbe(dir, id, record) {
  const path = dir + "/checks.json";
  const records = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : {};
  const previous = records[id];
  const history = previous ? [previous, ...(previous.history || [])] : [];
  const entries = [record, ...history].sort((a, b) => b.time - a.time);
  const distinct = new Map();
  for (const { history, ...entry } of entries) {
    const key = entry.modelId ?? (entry.model === "默认" ? "" : entry.model);
    if (!distinct.has(key)) distinct.set(key, entry);
  }
  const [latest, ...rest] = [...distinct.values()];
  records[id] = { ...latest, history: rest.slice(0, 9) };
  const tmp = path + "." + process.pid + ".tmp";
  writeFileSync(tmp, JSON.stringify(records, null, 2), { mode: 0o600 });
  renameSync(tmp, path);
  return records[id];
}
