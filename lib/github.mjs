import { jobAttempt, matchesRun, runTarget } from "../public/run.js";
import { jobSpans, earlierJob } from "../public/job-spans.js";
import { githubWait } from "../public/github-wait.js";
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
  // An ordinary office can look up a link on demand without polling a repository.
  const repo = name === undefined ? undefined : publicRepo(name);
  let next = 0,
    cached,
    failure,
    blockedUntil = 0,
    blockReason;
  function hold(limited, deadline) {
    if (deadline <= blockedUntil) return;
    blockedUntil = deadline;
    blockReason = limited ? "limit" : "network";
  }
  function unavailable(reason, retryAt) {
    return Object.assign(new Error("GitHub unavailable"), { reason, retryAt });
  }
  // Keep the final successful response usable, including cached jobs.
  // Only subsequent network requests have to wait for the quota reset.
  async function fetchWithQuota(url, options) {
    const response = await request(url, options);
    if (response.ok) {
      const { limited, retryAt } = githubWait(response, now());
      if (limited) hold(true, retryAt || now() + 60000);
    }
    return response;
  }
  async function read() {
    if (!repo) throw Error("Missing repository");
    const time = now();
    if (time < next && cached) return cached;
    if (time < blockedUntil)
      throw unavailable(blockReason, Math.max(next, blockedUntil));
    if (time < next) throw failure || unavailable("network", next);
    next = time + 180000;
    cached = undefined;
    failure = unavailable("network", next);
    try {
      const res = await fetchWithQuota(
        "https://api.github.com/repos/" + repo + "/actions/runs?per_page=50",
        {
          headers: { "User-Agent": "pixel-crew" },
          redirect: "error",
          credentials: "omit",
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!res.ok) {
        const { limited, retryAt: deadline } = githubWait(res, now());
        hold(limited, deadline || (limited ? now() + 900000 : 0));
        next = Math.max(next, deadline, blockedUntil);
        const reason = limited
          ? "limit"
          : [403, 404].includes(res.status)
            ? "access"
            : "network";
        failure = unavailable(reason, next);
        throw failure;
      }
      const rows = githubRows(repo, (await res.json()).workflow_runs);
      cached = { rows, checked: now() };
      return cached;
    } catch {
      // Never put response bodies or transport errors in a public receipt.
      throw failure;
    }
  }
  async function inspect(name, row) {
    if (now() < blockedUntil)
      return {
        error: blockReason === "limit" ? "limit" : "unavailable",
        retryAt: blockedUntil,
      };
    const result = await inspectAttempt(name, row, fetchWithQuota, now);
    if (result.error === "limit" || result.retryAt) {
      hold(result.error === "limit", result.retryAt || now() + 60000);
      return { ...result, retryAt: blockedUntil };
    }
    return result;
  }
  read.inspect = (row) => inspect(repo, row);
  async function metadata(path) {
    if (now() < blockedUntil)
      return {
        error: blockReason === "limit" ? "limit" : "unavailable",
        retryAt: blockedUntil,
      };
    const response = await fetchWithQuota(
      "https://api.github.com/repos/" + path.toLowerCase(),
      {
        headers: { "User-Agent": "pixel-crew" },
        redirect: "error",
        credentials: "omit",
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok) {
      const { limited, retryAt } = githubWait(response, now());
      if (limited || retryAt) hold(limited, retryAt || now() + 60000);
      return {
        error: limited
          ? "limit"
          : response.status === 404
            ? "missing"
            : "unavailable",
        ...(blockedUntil > now() ? { retryAt: blockedUntil } : {}),
      };
    }
    return { item: await response.json() };
  }
  read.lookup = async (input) => {
    const target = runTarget(input);
    if (!target?.run) return { error: "invalid" };
    let attempt = target;
    if (target.job) {
      const response = await metadata(
        target.repo + "/actions/jobs/" + target.job,
      );
      if (response.error) return response;
      attempt = jobAttempt(target, response.item);
      if (!attempt) throw Error("Job identity changed");
    }
    const response = await metadata(attempt.path);
    if (response.error) return response;
    const { item } = response;
    if (!matchesRun(attempt, item)) throw Error("Run identity changed");
    const [row] = githubRows(target.repo, [item]);
    // Resolve latest once. Even if a retry starts now, never mix attempts.
    try {
      const details = await inspect(target.repo, row);
      if (target.job && details.jobs) {
        const linkedJob = "https://github.com/" + target.path;
        const index = details.jobs.findIndex(
          (j) => j.url.toLowerCase() === linkedJob.toLowerCase(),
        );
        if (index < 0)
          return {
            error: details.total > details.jobs.length ? "partial" : "missing",
            row,
          };
        details.jobs.unshift(...details.jobs.splice(index, 1));
        details.linkedJob = linkedJob;
        details.jobs[0].url = linkedJob;
      }
      return { ...details, row };
    } catch {
      // Keep the resolved attempt pinned even if job details cannot be read.
      return { error: "unavailable", row };
    }
  };
  return read;
}

// Only query the exact run and attempt selected by the user. Build
// links from numeric identities and omit actors, runners, raw URLs and logs.
export async function inspectAttempt(
  name,
  row,
  request = fetch,
  now = Date.now,
) {
  const repo = publicRepo(name);
  const positive = (n) => Number.isSafeInteger(n) && n > 0;
  if (!positive(row?.runId) || !positive(row.attempt))
    throw Error("Invalid attempt");
  const path = repo + "/actions/runs/" + row.runId;
  const response = await request(
    "https://api.github.com/repos/" +
      path +
      "/attempts/" +
      row.attempt +
      "/jobs?per_page=100",
    {
      headers: { "User-Agent": "pixel-crew" },
      redirect: "error",
      credentials: "omit",
      signal: AbortSignal.timeout(15000),
    },
  );
  if (!response.ok) {
    const { limited, retryAt } = githubWait(response, now());
    return {
      error: limited ? "limit" : "unavailable",
      ...(retryAt ? { retryAt } : {}),
    };
  }
  const { total_count: total, jobs } = await response.json();
  if (
    !Array.isArray(jobs) ||
    jobs.length > 100 ||
    new Set(jobs.map((j) => j?.id)).size !== jobs.length ||
    !Number.isSafeInteger(total) ||
    total < jobs.length
  )
    throw Error("Invalid jobs");
  const result = jobs.map((job) => {
    const steps = job.steps ?? [];
    if (
      !positive(job.id) ||
      job.run_id !== row.runId ||
      job.run_attempt !== row.attempt ||
      !Array.isArray(steps)
    )
      throw Error("Job outside selected attempt");
    const status = clean(job.conclusion || job.status);
    const failed = steps
      .filter(
        (step) =>
          problems.has(step.conclusion) || step.conclusion === "cancelled",
      )
      .map((step) => ({
        number: positive(step.number) ? step.number : null,
        name: clean(step.name),
        status: step.conclusion,
      }));
    return {
      name: clean(job.name) || "Job " + job.id,
      url: "https://github.com/" + path + "/job/" + job.id,
      status,
      attention:
        problems.has(status) || status === "cancelled" || failed.length > 0,
      ...(earlierJob(job) ? { earlier: true } : {}),
      stepCount: steps.length,
      failed,
    };
  });
  // Reduce raw API records to relative durations and verified job links
  // before the display puts failed jobs first.
  const spans = total === jobs.length ? jobSpans(jobs) : null;
  let timing;
  if (spans) {
    const { elapsed, solo, overlap, gap, gaps, lanes } = spans;
    timing = { elapsed, solo, overlap, gap, timed: lanes.length };
    if (gaps.length) {
      const { from, to, before, after } = gaps[0];
      const boundary = (i) => {
        const job = result[jobs.indexOf(lanes[i].job)];
        return { name: job.name, url: job.url };
      };
      timing.longestGap = {
        from,
        to,
        before: boundary(before),
        after: boundary(after),
      };
    }
  }
  return {
    checked: now(),
    total,
    timing,
    jobs: result.sort((a, b) => Number(b.attention) - Number(a.attention)),
  };
}
