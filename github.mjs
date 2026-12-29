import { createHash } from "node:crypto";
export function publicRepo(value) {
  if (
    typeof value !== "string" ||
    !/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100}$/i.test(value) ||
    /\/\.{1,2}$/.test(value)
  )
    throw Error("Expected a public GitHub repository as owner/repo");
  return value.toLowerCase();
}
const digest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 24);
const clean = (value) =>
  String(value || "")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .slice(0, 160);
const problems = new Set([
  "failure",
  "timed_out",
  "startup_failure",
  "action_required",
]);
export function githubRows(repo, runs) {
  if (!Array.isArray(runs)) throw Error("Missing runs");
  const latest = new Map();
  for (const run of runs) {
    const { id, workflow_id, run_attempt, head_branch, status, conclusion } =
      run;
    const time = Date.parse(run.updated_at),
      created = Date.parse(run.created_at);
    if (
      ![id, workflow_id, run_attempt].every(
        (n) => Number.isSafeInteger(n) && n > 0,
      ) ||
      !Number.isFinite(time) ||
      !Number.isFinite(created) ||
      typeof status !== "string" ||
      (status === "completed" && !conclusion)
    )
      throw Error("Incomplete run");
    const pending = status !== "completed";
    // An unfinished retry must not bury the last completed result. Keep forks
    // with identically named branches and runs from different events separate.
    const key = digest([
      "github",
      repo,
      workflow_id,
      run.head_repository?.id ?? null,
      head_branch,
      run.event,
      pending,
    ]);
    const previous = latest.get(key);
    if (
      previous &&
      (previous.created > created ||
        (previous.created === created && previous.runId >= id))
    )
      continue;
    const url =
      "https://github.com/" +
      repo +
      "/actions/runs/" +
      id +
      "/attempts/" +
      run_attempt;
    const summary = [
      clean(run.event),
      clean(run.head_repository?.full_name) || repo,
      new Date(time).toISOString(),
      url,
    ].join(" · ");
    latest.set(key, {
      id: key,
      runId: id,
      event: clean(run.event),
      attempt: run_attempt,
      created,
      url,
      summary,
      detail: summary,
      title: [
        clean(run.name) || "Workflow " + workflow_id,
        clean(head_branch),
        Number.isSafeInteger(run.run_number) ? "#" + run.run_number : "",
      ]
        .filter(Boolean)
        .join(" · "),
      source: "GitHub Actions",
      group: "自动化",
      i: 4,
      time,
      next: 0,
      enabled: true,
      overdue: false,
      live: pending,
      inProgress: pending,
      status: pending ? status : conclusion,
      attention: !pending && problems.has(conclusion),
    });
  }
  return [...latest.values()].sort(
    (a, b) =>
      Number(b.attention) - Number(a.attention) || b.created - a.created,
  );
}
// Capture a job-time overview without changing the attention-first inbox.
export function actionsOverview(data) {
  if (!data.github || !data.checked) return;
  const rows = data.items.filter(
    (r) => r.source === "GitHub Actions" && r.runId,
  );
  if (!rows.length) return;
  return {
    repo: data.github,
    checked: data.checked,
    total: rows.length,
    attention: rows.filter((r) => r.attention).length,
    recent: rows
      .toSorted((a, b) => b.created - a.created || b.runId - a.runId)
      .slice(0, 3)
      .map(({ title, status, attempt, event, url, attention, live }) => ({
        title,
        status,
        attempt,
        event,
        url,
        attention,
        live,
      })),
  };
}
export function githubFeed(name, request = fetch, now = Date.now) {
  const repo = publicRepo(name);
  let next = 0,
    cached;
  return async () => {
    if (now() < next) {
      if (!cached) throw Error("Waiting to retry GitHub");
      return cached;
    }
    next = now() + 180000;
    cached = undefined;
    const res = await request(
      "https://api.github.com/repos/" + repo + "/actions/runs?per_page=50",
      {
        headers: { "User-Agent": "pixel-crew" },
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!res.ok) {
      if (res.status === 429 || res.status === 403)
        next = Math.max(
          next,
          now() + 900000,
          Number(res.headers.get("x-ratelimit-reset") || 0) * 1000 || 0,
        );
      throw Error("GitHub unavailable");
    }
    const rows = githubRows(repo, (await res.json()).workflow_runs);
    cached = { rows, checked: now() };
    return cached;
  };
}
