import { runTarget } from "../public/run.js";
import { matchesPlan } from "../public/plans.js";
import { execute, usesCollection } from "../skills/crew-audit/tools.mjs";
export const assignable = (r) =>
  ["自动化", "后台服务", "项目监听"].includes(r.group);
function owner(r) {
  if (r.runId) return 4;
  const t = r.title;
  if (/video|content|创作|视频/i.test(t)) return 3;
  if (/review|评审/i.test(t)) return 5;
  if (/test|测试/i.test(t)) return 4;
  if (/build|构建/i.test(t)) return 2;
  if (/remind|提醒/i.test(t)) return 1;
  return 0;
}
export function bind(state, data) {
  let changed = false;
  for (const r of data.items.filter(assignable)) {
    if (!Object.hasOwn(state.owners, r.id)) {
      const a =
        state.staff.find((a) => a.id === "staff-" + owner(r)) || state.staff[0];
      if (a) {
        state.owners[r.id] = a.id;
        changed = true;
      }
    }
  }
  return changed;
}
// A GitHub timestamp can change without a new attempt, or stay the same
// across attempts. Match the completed-row ordering used by githubRows.
export function followPoint(row) {
  const { runId, attempt, created } = row;
  return {
    after: row.time || 0,
    ...(runId ? { github: { runId, attempt, created } } : {}),
  };
}

function newer(row, rule) {
  const last = rule.github;
  if (!row.runId || !last) return row.time > rule.after;
  if (row.runId === last.runId) return row.attempt > last.attempt;
  if (last.created != null && row.created !== last.created)
    return row.created > last.created;
  return row.runId > last.runId;
}

// Older offices only saved the update time. Recover the exact attempt
// from a matching checked receipt before it can be replaced by a refresh.
function restorePoint(rule, receipt, row) {
  if (
    !rule ||
    rule.github ||
    !row.runId ||
    !receipt?.checked ||
    receipt.owner !== rule.owner ||
    receipt.sourceTime !== rule.after
  )
    return false;
  const prior = runTarget(receipt.key?.split("|")[1]);
  if (!prior?.attempt) return false;
  rule.github = { runId: prior.run, attempt: prior.attempt };
  if (prior.run === row.runId) rule.github.created = row.created;
  return true;
}

export async function reconcile(state, data, save, dispatch) {
  if (!data.time || data.error) return;
  if (bind(state, data)) save();
  if (state.paused) return;
  const plans = data.items.filter(
    (r) => r.group === "自动化" && r.enabled && !r.live && !r.inProgress,
  );
  const batch = new Map();
  for (const r of plans) {
    const source = r.source;
    if (data.sources?.some(([name, , ok]) => name === source && !ok)) continue;
    const agent = state.staff.find((a) => a.id === state.owners[r.id]);
    if (!agent) continue;
    if (restorePoint(state.follow?.[r.id], state.receipts[r.id], r)) save();
    const key = [
      r.time,
      ...(r.runId ? [r.url] : []),
      r.status,
      r.delivery || "",
      r.next || 0,
      agent.revision,
      ...agent.tools,
    ].join("|");
    if (
      state.receipts[r.id]?.checked &&
      (r.runId || matchesPlan(r, state.receipts[r.id])) &&
      state.receipts[r.id]?.key === key &&
      state.receipts[r.id]?.owner === agent.id
    )
      continue;
    const tools = agent.tools;
    const results = [
      {
        tool: "source",
        collectedAt: data.time,
        value: {
          source: r.source,
          title: r.title,
          lastRun: r.time ? new Date(r.time).toLocaleString("zh-CN") : null,
          status: r.status,
          delivery: r.delivery || "无回执",
          schedule: r.summary,
        },
      },
    ];
    for (const tool of tools) {
      if (!batch.has(tool))
        batch.set(
          tool,
          execute(tool, AbortSignal.timeout(30000), data).catch(() => null),
        );
      const value = await batch.get(tool);
      results.push({
        tool,
        value,
        collectedAt: usesCollection(tool) ? data.time : undefined,
      });
    }
    if (
      state.owners[r.id] !== agent.id ||
      !state.staff.includes(agent) ||
      state.paused
    )
      continue;
    const checked = results.every((x) => x.value !== null);
    state.receipts[r.id] = {
      owner: agent.id,
      key,
      time: Date.now(),
      status: r.status,
      delivery: r.delivery || "未记录",
      checked,
      results,
      sourceTime: r.time,
      next: r.next,
    };
    const rule = state.follow?.[r.id];
    if (
      checked &&
      rule &&
      newer(r, rule) &&
      rule.owner === agent.id &&
      rule.revision === agent.revision
    ) {
      dispatch(agent, r, state.receipts[r.id]);
      Object.assign(rule, followPoint(r));
    }
    save();
  }
}
