// Match the server's single local queue. Remote scheduler entries are reference only.
export const dueOrder = (a, b) =>
  Number(!!b.urgent) - Number(!!a.urgent) || a.at - b.at;
export function orderedJobs(jobs, now) {
  const sections = {
    running: [],
    ready: [],
    scheduled: [],
    review: [],
    past: [],
  };
  for (const j of jobs) {
    const bucket =
      j.status === "queued"
        ? j.at > now
          ? "scheduled"
          : "ready"
        : ["running", "review"].includes(j.status)
          ? j.status
          : "past";
    sections[bucket].push(j);
  }
  sections.ready.sort(dueOrder);
  sections.scheduled.sort((a, b) => a.at - b.at || dueOrder(a, b));
  sections.past.reverse();
  sections.review.reverse();
  return sections;
}
// Keep enqueue order for ties. Reverse only completed/review buckets.
export function deskJob(jobs, now) {
  const { running, ready, review, scheduled, past } = orderedJobs(jobs, now);
  return running[0] || ready[0] || review[0] || scheduled[0] || past[0];
}

export function schedule(plans, jobs, now) {
  const { ready, scheduled } = orderedJobs(jobs, now);
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const ticks = Array.from({ length: 9 }, (_, i) =>
    new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + i,
    ).getTime(),
  );
  const slots = Array.from({ length: 8 }, (_, i) => ({
    day: ticks[i],
    rows: [],
  }));
  // During the 15-minute grace period a recorded run can still belong
  // to the previous local day. Keep that day addressable in an open dialog.
  const previous = {
    day: new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() - 1,
    ).getTime(),
    rows: [],
  };
  const overdue = [],
    later = [],
    unknown = [];
  const entries = plans
    .filter((r) => r.enabled)
    .map((r) => ({ time: r.next, r }))
    .concat(scheduled.map((j) => ({ time: j.at, j })))
    .sort((a, b) => (a.time || Infinity) - (b.time || Infinity));
  for (const e of entries) {
    if (!e.time) {
      unknown.push(e);
      continue;
    }
    if (!e.j && e.time < now - 900000) {
      overdue.push(e);
      continue;
    }
    const day = slots.find((s, i) => e.time >= s.day && e.time < ticks[i + 1]);
    if (day) day.rows.push(e);
    else if (e.time >= ticks[8]) later.push(e);
    else previous.rows.push(e);
  }
  return { slots, previous, later, overdue, unknown, ready };
}
export function stageRows(j) {
  if (!j.team?.length) return [];
  const staff = j.team;
  const buckets = j.department
    ? [[0], staff.slice(1).map((_, k) => k + 1), [0]]
    : staff.length === 1
      ? [[0]]
      : [[0], [1], [2, 3], [4]];
  const titles = j.department
    ? ["组长分工", "组员执行", "复核汇总"]
    : staff.length === 1
      ? ["独立办理"]
      : ["梳理目标", "拆分任务", "并行执行", "独立复核"];
  const stopped = ["failed", "cancelled"].includes(j.status);
  const retry = (j.events || []).some((e) =>
    /根据反馈修订|按组长意见修订/.test(e.msg),
  );
  return buckets.map((bucket, n) => ({
    title: titles[n],
    people: bucket.map((i) => {
      const last = n === buckets.length - 1,
        lead = j.department && i === 0;
      const doing = j.busy?.includes(i) && (!lead || last === !!j.division);
      const calls = (j.calls || []).filter((c) => c.i === i);
      const finished =
        lead && !last
          ? !!j.division
          : (!lead || !!j.review) &&
            (j.done || []).includes(i) &&
            (!retry ||
              (!last && n !== buckets.length - 2) ||
              calls.length >= 2 + (lead ? 1 : 0));
      const state = doing
        ? "busy"
        : finished
          ? "done"
          : stopped
            ? "halt"
            : "wait";
      return { agent: staff[i], state };
    }),
  }));
}
export function duration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)),
    m = Math.floor(s / 60);
  return m >= 60
    ? Math.floor(m / 60) + " 小时 " + (m % 60) + " 分"
    : m
      ? m + " 分 " + (s % 60) + " 秒"
      : s + " 秒";
}
export function typicalRun(job, jobs) {
  const model = (j) => [
    j.workflow,
    j.department?.id,
    j.useTools,
    j.team?.map((a) => [a.id, a.revision, a.provider, a.model]),
  ];
  const key = JSON.stringify(model(job));
  const values = jobs
    .filter(
      (j) =>
        j.id !== job.id &&
        ["returned", "review", "complete"].includes(j.status) &&
        j.startedAt &&
        JSON.stringify(model(j)) === key,
    )
    .map(
      (j) =>
        (j.deliveredAt ||
          j.events?.find((e) => /交付|等待总经理|等待确认|待确认/.test(e.msg))
            ?.time) - j.startedAt,
    )
    .filter((t) => Number.isFinite(t) && t > 0)
    .slice(-20)
    .sort((a, b) => a - b);
  if (values.length < 3) return null;
  const mid = Math.floor(values.length / 2);
  return {
    count: values.length,
    median: (values[mid] + values[values.length - 1 - mid]) / 2,
  };
}

export function hasDelivery(j) {
  return !!j?.review && ["review", "complete", "returned"].includes(j.status);
}

// Notification delivery can change after a run finishes, independently of
// its status. A previously acknowledged run must not hide a new failure.
export function reviewStamp(row) {
  const stamp =
    row.time +
    "|" +
    row.status +
    (row.runId ? "|" + row.runId + "|" + row.attempt : "");
  return row.delivery ? stamp + "|" + row.delivery : stamp;
}

// Mutually exclusive lanes; an execution error is not necessarily a defect.
export function inboxLane(r) {
  if (r.group === "代码协作") return 3;
  if (r.group === "内容创作") return 1;
  if (
    r.group === "后台服务" ||
    (r.runId && r.attention) ||
    r.delivery === "failed" ||
    r.overdue ||
    /过期|超时|异常|失败|skipped|failed|error/i.test(r.status)
  )
    return 0;
  return 2;
}

// Restore identities in their original order. Never pick a replacement for a
// missing employee, lead or source owner from the current roster.
export function draftRoute(job, state, sources) {
  const team = job.team?.map((a) => {
    const employee = state.staff.find((current) => current.id === a.id);
    return employee && a.route ? { ...employee, route: a.route } : employee;
  });
  if (!team?.length || team.some((a) => !a)) return null;
  const unit = job.department?.id;
  if (unit) {
    const dept = state.departments.find((d) => d.id === unit);
    if (
      dept?.lead !== team[0].id ||
      team.length < 2 ||
      team.length > 5 ||
      team.some((a) => a.department !== unit)
    )
      return null;
  } else if (![1, 5].includes(team.length)) return null;
  if (
    job.sourceId &&
    (!sources.some(
      (s) =>
        s.id === job.sourceId &&
        (!s.runId || reviewStamp(s) === job.sourceStamp),
    ) ||
      !team.some((a) => a.id === state.owners[job.sourceId]))
  )
    return null;
  return {
    team,
    unit,
    sourceId: job.sourceId,
    useTools: !!job.useTools,
    changed: team.some((a, i) => a.revision !== job.team[i].revision),
  };
}
