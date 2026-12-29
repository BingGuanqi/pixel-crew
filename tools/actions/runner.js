// A timestamp span can include time spent waiting for a machine. Only
// offer the check for this attempt's own job with an explicit empty step list.
function runnerCheck(parent, view, run, job) {
  const path = view.repo + "/check-runs/" + job.id;
  if (
    job.status !== "completed" ||
    job.conclusion !== "cancelled" ||
    earlierJob(job) ||
    job.runner_id ||
    job.runner_name ||
    job.steps?.length !== 0 ||
    typeof job.check_run_url !== "string" ||
    job.check_run_url.toLowerCase() !==
      ("https://api.github.com/repos/" + path).toLowerCase()
  )
    return;

  const panel = make("div", "runnerCheck");
  const title = make("b");
  const detail = make("span");
  const control = make("button");
  const body = make("div");
  body.setAttribute("role", "status");
  const link = jobLink(view.repo, run, job, "checkedJob");
  link.title = link.textContent;
  body.append(link, title, detail);
  const icon = make("canvas", "worker");
  avatar(icon, 2);
  icon.setAttribute("aria-hidden", "true");
  panel.append(icon, body, control);
  parent.append(panel);
  const key = [run.id, job.run_attempt, job.id].join("/");
  const draw = () => {
    const state = view.runnerNotes.get(key);
    const pending = state === "pending";
    const finished = state === "unassigned" || state === "unknown";
    control.disabled = waiting() || busy || !!problem;
    control.setAttribute("aria-disabled", String(pending || control.disabled));
    const action = pending
      ? tr("Checking…", "核对中…")
      : finished
        ? tr("Check again", "重新核对")
        : tr("Check runner", "核对执行机");
    control.textContent = action;
    const attempt = tr(
      "Attempt " + job.run_attempt,
      "第 " + job.run_attempt + " 次",
    );
    control.setAttribute(
      "aria-label",
      action + " · " + attempt + " · " + (job.name || "#" + job.id),
    );
    panel.classList.toggle("unassigned", state === "unassigned");
    let heading = tr("Did a runner start?", "执行机启动了吗？");
    let note = tr(
      "Read public annotations · 1 request",
      "读取公开注释 · 1 次请求",
    );
    if (state === "unassigned") {
      const ms = jobSpans([job])?.elapsed;
      heading = tr("No runner picked up this job", "未分配到执行机");
      note = tr(
        "GitHub reports a runner allocation failure. " +
          (ms === undefined
            ? "No steps recorded."
            : ms / 1000 + " s between timestamps · 0 steps recorded."),
        "GitHub 注释确认执行机分配失败。" +
          (ms === undefined
            ? "没有步骤记录。"
            : "起止相差 " + ms / 1000 + " 秒，记录了 0 个步骤。"),
      );
    } else if (state === "unknown") {
      heading = tr("Reason unconfirmed", "取消原因未确认");
      note = tr(
        "No matching allocation failure in the first 100 annotations. Open the job for details.",
        "前 100 条注释中未找到执行机分配失败的记录。请打开任务核对。",
      );
    } else if (state === "error" || state === "limit") {
      heading =
        state === "limit"
          ? tr("GitHub rate limit", "GitHub 请求受限")
          : tr("Annotations unavailable", "无法读取注释");
      note = tr(
        "Reason unknown. Try again later or open the job.",
        "原因未知。请稍后重试或打开任务核对。",
      );
    }
    title.textContent = attempt + " · " + heading;
    detail.textContent = note;
  };
  control.onclick = async () => {
    if (
      busy ||
      waiting() ||
      problem ||
      view !== data ||
      view.runnerNotes.get(key) === "pending"
    )
      return;
    view.runnerNotes.set(key, "pending");
    draw();
    let state = "error";
    try {
      const response = await request(path + "/annotations?per_page=100");
      if (!response.ok) {
        if (hold(response)) state = "limit";
      } else {
        const rows = await response.json();
        // Keep a classification only. Capacity notices, arbitrary step output
        // and absent logs cannot establish why a job was cancelled.
        if (Array.isArray(rows) && rows.length <= 100) {
          state = rows.some(
            (a) =>
              a?.path === ".github" &&
              a.annotation_level === "failure" &&
              a.message ===
                "The job was not acquired by Runner of type hosted even after multiple attempts",
          )
            ? "unassigned"
            : "unknown";
        }
      }
    } catch {
      // Reading annotations never invalidates the job records.
    }
    view.runnerNotes.set(key, state);
    if (waiting()) paint();
    else if (view === data) {
      if (panel.isConnected) draw();
      else paint();
    }
  };
  draw();
}
