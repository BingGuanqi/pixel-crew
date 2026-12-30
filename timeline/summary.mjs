import { replaySvg } from "./replay.mjs";
import { jobSpans, earlierJob } from "../public/job-spans.js";
import { validJobs } from "../public/run.js";

// Keep the chart narrow enough to fit next to the exact times in a summary.
// Scale offsets before rounding so even a short job gets one cell.
function bar(lane, start, elapsed) {
  const width = 9;
  if (!elapsed || !lane.length) return "·".repeat(width);
  const from = Math.floor(((lane.start - start) * width) / elapsed);
  const to = Math.ceil(((lane.end - start) * width) / elapsed);
  return "·".repeat(from) + "█".repeat(to - from) + "·".repeat(width - to);
}

const conclusions = new Map([
  ["success", ["Pass", "成功"]],
  ["failure", ["Fail", "失败"]],
  ["cancelled", ["Cancelled", "取消"]],
  ["timed_out", ["Timed out", "超时"]],
  ["neutral", ["Neutral", "中性"]],
  ["action_required", ["Action required", "需处理"]],
  ["startup_failure", ["Startup failure", "启动失败"]],
  ["stale", ["Stale", "已过期"]],
]);

// A hosted job may be cancelled without reaching a runner. Its timestamps
// still belong in the API span totals, but cannot prove any step ran.
const noSteps = ({ job }) =>
  job.conclusion === "cancelled" && !job.steps?.length;

// Count each job at most once, even when its reported steps overlap.
// Keep measurements inside the job's span. Runner and job clocks can differ.
function stepCoverage(lanes) {
  const events = [];
  let clipped = false;
  const intervals = [];
  for (const { job, start, end } of lanes) {
    const parts = [];
    if (!Array.isArray(job.steps)) return null;
    for (const step of job.steps) {
      if (step?.conclusion === "skipped") continue;
      if (
        step?.status !== "completed" ||
        typeof step.started_at !== "string" ||
        typeof step.completed_at !== "string"
      )
        return null;
      const from = Date.parse(step.started_at);
      const to = Date.parse(step.completed_at);
      if (!Number.isFinite(from) || !Number.isFinite(to) || to < from)
        return null;
      const left = Math.max(start, from),
        right = Math.min(end, to);
      if (from < start || to > end) clipped = true;
      if (right > left) parts.push([left, right]);
    }
    // The summary and the replay use the same per-job union.
    const merged = [];
    for (const [left, right] of parts.sort((a, b) => a[0] - b[0])) {
      const prev = merged.at(-1);
      if (prev && prev[1] >= left) prev[1] = Math.max(prev[1], right);
      else merged.push([left, right]);
    }
    intervals.push(merged);
    for (const [left, right] of merged) {
      events.push([left, job.id, 1], [right, job.id, -1]);
    }
  }

  const active = new Map();
  let covered = 0,
    overlap = 0,
    previous = 0;
  for (const [time, id, change] of events.sort((a, b) => a[0] - b[0])) {
    if (active.size) covered += time - previous;
    if (active.size > 1) overlap += time - previous;
    const count = (active.get(id) ?? 0) + change;
    if (count) active.set(id, count);
    else active.delete(id);
    previous = time;
  }
  return { covered, overlap, clipped, intervals };
}

function report(data, zh, link, replay) {
  const tr = (en, cn) => (zh ? cn : en);
  const { jobs, total_count: total } = data;
  const spans = jobSpans(jobs);
  const timed = spans?.lanes.length ?? 0;
  const complete = jobs.length === total;
  const steps = complete && spans ? stepCoverage(spans.lanes) : null;
  const outputs = [
    "timed=" + timed,
    "window-ms=" + (spans?.elapsed ?? ""),
    "overlap-ms=" + (spans?.overlap ?? ""),
    "solo-ms=" + (complete && spans ? spans.solo : ""),
    "gap-ms=" + (complete && spans ? spans.gap : ""),
    "peak-jobs=" + (complete ? (spans?.peak ?? "") : ""),
    "peak-at-ms=" + (complete ? (spans?.peakAt ?? "") : ""),
    "step-coverage-ms=" + (steps?.covered ?? ""),
    "step-overlap-ms=" + (steps?.overlap ?? ""),
    "",
  ].join("\n");
  const lines = ["## Pixel Crew · " + tr("Job timeline", "任务时间线"), ""];
  if (total > jobs.length)
    lines.push(
      tr(
        "**Partial list.** Only the first " +
          jobs.length +
          " of " +
          total +
          " jobs were fetched.",
        "**列表不完整。** 共 " +
          total +
          " 项，仅读取前 " +
          jobs.length +
          " 项。",
      ),
      "",
    );
  const prior = jobs.filter(earlierJob).length;
  if (prior)
    lines.push(
      tr("Earlier results excluded from timing", "未计入耗时的早期结果") +
        " · **" +
        prior +
        "**. " +
        tr(
          "These jobs finished before their retry records were created.",
          "这些任务在本次重跑记录创建之前就已结束。",
        ),
      "",
    );
  if (!spans) {
    lines.push(
      tr(
        "No completed job has usable timestamps yet.",
        "还没有起止时间完整的已结束任务。",
      ),
    );
  } else {
    const { lanes, start, elapsed, overlap } = spans;
    const uncertain = lanes.some(noSteps);
    const sec = (ms) => ms / 1000 + tr(" s", " 秒");
    lines.push(
      "**" +
        timed +
        "/" +
        total +
        tr(" jobs timed", " 项有时间记录") +
        "** · " +
        tr("Window ", "跨度 ") +
        sec(elapsed) +
        " · " +
        tr("Overlap ", "重叠 ") +
        sec(overlap),
      "",
      tr("| Job | Start → End | Time |", "| 任务 | 开始 → 结束 | 耗时 |"),
      "| --- | :---: | ---: |",
    );
    const label = (i, prefix = tr("Job ", "任务 ")) =>
      link
        ? "[" + prefix + (i + 1) + "](" + link + lanes[i].job.id + ")"
        : prefix + (i + 1);
    lanes.forEach((lane, i) => {
      const status = noSteps(lane)
        ? tr("Cancelled · no steps reported", "取消 · 无步骤记录")
        : (conclusions.get(lane.job.conclusion)?.[zh ? 1 : 0] ??
          tr("Other", "其他"));
      const offsets =
        (lane.start - start) / 1000 + " → " + sec(lane.end - start);
      lines.push(
        "| " +
          label(i, "") +
          "<br>" +
          status +
          " | `" +
          bar(lane, start, elapsed) +
          "`<br>" +
          offsets +
          " | " +
          sec(lane.length) +
          " |",
      );
    });
    if (steps) {
      lines.push(
        "",
        tr("Step coverage ", "步骤覆盖 ") +
          "**" +
          sec(steps.covered) +
          "** · " +
          tr("Step overlap across jobs ", "跨任务步骤重叠 ") +
          sec(steps.overlap) +
          " · " +
          tr("No step recorded for ", "无步骤覆盖 ") +
          sec(elapsed - steps.covered),
      );
      if (steps.clipped)
        lines.push(
          "",
          tr(
            "Some steps extend outside their job timestamps. Only the part inside each job counts.",
            "部分步骤的时间超出所属任务的起止范围，仅统计范围内的部分。",
          ),
        );
    } else if (
      complete &&
      lanes.some((lane) => Array.isArray(lane.job.steps))
    ) {
      lines.push(
        "",
        tr(
          "Step coverage unavailable. Some step records are missing or have incomplete times.",
          "步骤记录或起止时间不完整，无法统计步骤覆盖时间。",
        ),
      );
    }
    if (uncertain)
      lines.push(
        "",
        tr(
          "GitHub reported no steps for a cancelled job. Its timestamps count toward the timeline, including overlap. Check the run annotations before treating this as execution time.",
          "部分已取消的任务没有步骤记录。统计跨度和重叠时长时仍计入这些任务。请查看运行注释，确认是否实际执行。",
        ),
      );
    if (complete) {
      lines.push(
        "",
        (uncertain
          ? tr("One recorded span ", "仅一项有记录 ")
          : tr("One job ", "单项运行 ")) +
          sec(spans.solo) +
          " · " +
          tr("No timed job ", "计时空档 ") +
          sec(spans.gap),
      );
      if (spans.peak >= 2) {
        const at = start + spans.peakAt;
        const members = lanes.flatMap((lane, i) =>
          lane.start <= at && at < lane.end ? [label(i)] : [],
        );
        const limit = 4;
        const more = members.length - limit;
        lines.push(
          "",
          (uncertain
            ? tr("Peak overlap · **", "重叠峰值 · **")
            : tr("Peak · **", "并行峰值 · **")) +
            spans.peak +
            tr(" jobs** at +", " 项** · +") +
            sec(spans.peakAt) +
            " · " +
            members.slice(0, limit).join(tr(", ", "、")) +
            (more > 0
              ? tr(" and " + more + " more", "，另有 " + more + " 项")
              : ""),
        );
      }
      const gap = spans.gaps[0];
      if (gap) {
        const range = gap.from / 1000 + " → " + sec(gap.to);
        lines.push(
          "",
          tr("Longest gap", "最长空档") +
            " · **" +
            sec(gap.length) +
            "** (" +
            range +
            ") · " +
            label(gap.before) +
            " → " +
            label(gap.after) +
            ".",
          "",
          tr(
            "No timed job covers this interval. The timestamps alone cannot tell us why.",
            "这段时间没有计时任务覆盖，仅凭时间戳无法判断原因。",
          ),
        );
      }
    }
    // A point inside the last job cannot cut its solo time short. If
    // the window ends in a gap, there is no job running at the finish.
    if (timed > 1 && complete) {
      const [last, prior] = lanes
        .filter((lane) => lane.length > 0)
        .sort((a, b) => b.end - a.end);
      if (last && last.end === start + elapsed) {
        const alone = last.end - Math.max(last.start, prior?.end ?? start);
        if (alone > 0) {
          const name = label(lanes.indexOf(last));
          lines.push(
            "",
            last.job.conclusion === "cancelled"
              ? tr(
                  "Only " +
                    name +
                    " has a recorded span in the final **" +
                    sec(alone) +
                    "**.",
                  "最后 **" + sec(alone) + "** 只有" + name + " 有时间记录。",
                )
              : name +
                  tr(
                    " ran alone for the final **" +
                      sec(alone) +
                      "** of the timed jobs.",
                    " 在记录结束前单独运行了 **" + sec(alone) + "**。",
                  ),
          );
        }
      }
    }
  }
  lines.push(
    "",
    tr(
      "This attempt only. Open jobs (including this report), skipped jobs and missing times are excluded. Overlap counts time with two or more jobs once. Spans can include waiting.",
      "仅统计本次尝试。未结束的任务（含本报告）、已跳过或缺少时间的任务不计入。两项或更多任务的记录重叠时只统计一次。记录时长可能包含等待。",
    ),
    "",
  );
  const result = { markdown: lines.join("\n"), outputs };
  if (replay) {
    result.svg = steps && spans.elapsed ? replaySvg(spans, steps, zh) : "";
    if (!result.svg)
      result.markdown +=
        "\n" +
        tr(
          "No replay file. A complete step timeline with a positive window and at most 2,000 merged intervals is required.",
          "未生成回放文件。需要完整的步骤记录、正数时间跨度和不超过 2,000 段合并后的步骤区间。",
        ) +
        "\n";
  }
  return result;
}

export async function timeline(env, request = fetch) {
  const {
    GITHUB_REPOSITORY: repo,
    GITHUB_RUN_ID: id,
    GITHUB_RUN_ATTEMPT: attempt,
    INPUT_LANGUAGE: language = "en",
    INPUT_LINKS: links = "false",
    INPUT_REPLAY: replay = "false",
    INPUT_TOKEN: token,
  } = env;
  if (
    !token ||
    env.GITHUB_API_URL !== "https://api.github.com" ||
    !/^[\w-]+\/[\w.-]+$/.test(repo) ||
    ["..", "."].includes(repo.split("/")[1]) ||
    ![id, attempt].every(
      (n) => /^[1-9]\d*$/.test(n) && Number.isSafeInteger(+n),
    ) ||
    !["true", "false"].includes(links) ||
    !["true", "false"].includes(replay) ||
    !["en", "zh"].includes(language)
  )
    throw Error("Invalid action inputs");
  const path = repo + "/actions/runs/" + id;
  const response = await request(
    "https://api.github.com/repos/" +
      path +
      "/attempts/" +
      attempt +
      "/jobs?per_page=100",
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + token,
      },
      signal: AbortSignal.timeout(15000),
      redirect: "error",
    },
  );
  if (!response.ok) throw Error("Jobs unavailable");
  const data = await response.json();
  if (
    !validJobs({ id: +id, run_attempt: +attempt }, data) ||
    data.total_count === undefined
  )
    throw Error("Unexpected job list");
  return report(
    data,
    language === "zh",
    links === "true" ? "https://github.com/" + path + "/job/" : "",
    replay === "true",
  );
}
