import { validJobs, jobSpans } from "../tools/actions/run.js";

// Keep the chart narrow enough to fit next to the exact times in a summary.
// Scale offsets before rounding so even a short job gets one cell.
function bar(lane, start, elapsed) {
  const width = 18;
  if (!elapsed || !lane.length) return "·".repeat(width);
  const from = Math.floor(((lane.start - start) * width) / elapsed);
  const to = Math.ceil(((lane.end - start) * width) / elapsed);
  return "·".repeat(from) + "█".repeat(to - from) + "·".repeat(width - to);
}

const conclusions = new Map([
  ["success", ["Passed", "成功"]],
  ["failure", ["Failed", "失败"]],
  ["cancelled", ["Cancelled", "取消"]],
  ["timed_out", ["Timed out", "超时"]],
  ["neutral", ["Neutral", "中性"]],
  ["action_required", ["Action required", "需处理"]],
  ["startup_failure", ["Startup failure", "启动失败"]],
  ["stale", ["Stale", "已过期"]],
]);

function report(data, zh, link) {
  const tr = (en, cn) => (zh ? cn : en);
  const { jobs, total_count: total } = data;
  const spans = jobSpans(jobs);
  const timed = spans?.lanes.length ?? 0;
  const outputs = [
    "timed=" + timed,
    "window-ms=" + (spans?.elapsed ?? ""),
    "overlap-ms=" + (spans?.overlap ?? ""),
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
  if (!spans) {
    lines.push(
      tr(
        "No completed job has usable timestamps yet.",
        "还没有起止时间完整的已结束任务。",
      ),
    );
  } else {
    const { lanes, start, elapsed, overlap } = spans;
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
      tr(
        "| Job | Timeline | Start | Duration | Result |",
        "| 任务 | 时间线 | 开始 | 时长 | 结果 |",
      ),
      "| --- | --- | ---: | ---: | --- |",
    );
    const label = (i) =>
      link
        ? "[" +
          tr("Job ", "任务 ") +
          (i + 1) +
          "](" +
          link +
          lanes[i].job.id +
          ")"
        : tr("Job ", "任务 ") + (i + 1);
    lanes.forEach((lane, i) => {
      const status =
        conclusions.get(lane.job.conclusion)?.[zh ? 1 : 0] ??
        tr("Other", "其他");
      lines.push(
        "| " +
          label(i) +
          " | `" +
          bar(lane, start, elapsed) +
          "` | +" +
          sec(lane.start - start) +
          " | " +
          sec(lane.length) +
          " | " +
          status +
          " |",
      );
    });
    // If the final job started after the others ended, exclude the gap.
    if (timed > 1 && jobs.length === total) {
      const [last, prior] = [...lanes].sort((a, b) => b.end - a.end);
      const alone = last.end - Math.max(last.start, prior.end);
      if (alone > 0)
        lines.push(
          "",
          label(lanes.indexOf(last)) +
            tr(
              " ran alone for the final **" +
                sec(alone) +
                "** of the timed jobs.",
              " 在记录结束前单独运行了 **" + sec(alone) + "**。",
            ),
        );
    }
  }
  lines.push(
    "",
    tr(
      "This attempt only. Open jobs (including this report), skipped jobs and missing times are excluded. Overlap counts time with two or more jobs once. Spans can include waiting.",
      "仅统计本次尝试。未结束的任务（含本报告）、已跳过或缺少时间的任务不计入。两项或更多任务同时运行的时段只统计一次。记录时长可能包含等待。",
    ),
    "",
  );
  return { markdown: lines.join("\n"), outputs };
}

export async function timeline(env, request = fetch) {
  const {
    GITHUB_REPOSITORY: repo,
    GITHUB_RUN_ID: id,
    GITHUB_RUN_ATTEMPT: attempt,
    INPUT_LANGUAGE: language = "en",
    INPUT_LINKS: links = "false",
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
  );
}
