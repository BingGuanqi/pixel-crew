// Names are display labels, not job identities. Only pair unique, exact
// labels on complete lists. The links on both sides keep their own IDs.
function pairAttempts(before, current) {
  function index({ jobs }) {
    const map = new Map();
    for (const job of jobs) {
      const name = job.name;
      if (typeof name === "string" && name.trim())
        map.set(name, map.has(name) ? null : job);
    }
    return map;
  }
  const first = index(before),
    second = index(current);
  const pairs = [];
  for (const [name, job] of second) {
    const old = first.get(name);
    if (old && job) {
      const changed =
        (old.conclusion || old.status) !== (job.conclusion || job.status);
      pairs.push({ name, old, job, changed });
    }
  }
  return pairs.sort((a, b) => Number(b.changed) - Number(a.changed));
}

function attemptSide(view, run, job, number) {
  const raw = job.conclusion || job.status || "unknown";
  const state =
    zh && Object.hasOwn(labelsCN, raw)
      ? labelsCN[raw]
      : raw.replaceAll("_", " ");
  const link = jobLink(view.repo, run, job, "attemptSide");
  link.replaceChildren(
    make("span", "", tr("Attempt ", "第 ") + number + tr(" ↗", " 次 ↗")),
    make("b", "", state),
  );
  link.style.setProperty("--tint", colors[indexOfRun(job)]);
  let note;
  if (earlierJob(job)) note = tr("Earlier result", "早期结果");
  else if (job.conclusion === "cancelled" && !job.steps?.length)
    note = tr("No steps reported", "无步骤记录");
  else {
    const ms = jobSpans([job])?.elapsed;
    if (ms !== undefined) note = ms / 1000 + tr(" s", " 秒");
  }
  if (note) link.append(make("span", "", note));
  return link;
}

function attemptReport(view, run, previous, current) {
  const area = make("div", "attemptReport");
  if (
    previous.total_count !== previous.jobs.length ||
    current.total_count !== current.jobs.length
  ) {
    area.append(
      make(
        "p",
        "",
        tr(
          "Incomplete job lists. Open both attempts on GitHub to compare.",
          "任务列表不完整，请在 GitHub 查看两次运行。",
        ),
      ),
    );
    return area;
  }
  const pairs = pairAttempts(previous, current);
  const changes = pairs.filter((pair) => pair.changed).length;
  const title = make("div", "pairTitle");
  const lead = make("canvas", "worker");
  avatar(lead, 4);
  lead.setAttribute("aria-hidden", "true");
  title.append(
    lead,
    make(
      "b",
      "",
      tr(
        changes + " of " + pairs.length + " matched jobs changed status",
        "状态变化 " + changes + " 项 · 配对 " + pairs.length + " 项",
      ),
    ),
  );
  area.append(title);
  const carried = pairs.filter((pair) => earlierJob(pair.job)).length;
  const omitted = [previous, current].map(
    (list) => list.jobs.length - pairs.length,
  );
  if (omitted.some(Boolean))
    area.append(
      make(
        "p",
        "meta",
        tr(
          "Unpaired by name (previous / current) · " +
            omitted.join(" / ") +
            ". Duplicate or missing names are excluded.",
          "未配对（上次 / 本次）· " +
            omitted.join(" / ") +
            "。不匹配重名或缺少名称的任务。",
        ),
      ),
    );
  if (!pairs.length) {
    title.lastChild.textContent = tr(
      "No unique matches",
      "没有可唯一配对的任务",
    );
    return area;
  }
  const rest = make("details", "samePairs");
  rest.append(
    make(
      "summary",
      "",
      tr("Same status", "状态未变") + " · " + (pairs.length - changes),
    ),
  );
  if (carried)
    title.after(
      make(
        "p",
        "meta",
        tr("Earlier results in this attempt", "本次配对中沿用的早期结果") +
          " · " +
          carried,
      ),
    );
  for (const { name, job, old, changed } of pairs) {
    const row = make("div", "pairRow");
    row.append(
      make("b", "pairName", name),
      attemptSide(view, run, old, run.run_attempt - 1),
      make("span", "flowArrow", "→"),
      attemptSide(view, run, job, run.run_attempt),
    );
    (changed ? area : rest).append(row);
    runnerCheck(changed ? area : rest, view, run, old);
  }
  if (rest.children.length > 1) {
    rest.open = !changes && pairs.length <= 6;
    area.append(rest);
  }
  area.append(
    make(
      "p",
      "meta",
      tr(
        "Matched by unique name. Open a record to check the steps. Times can include waiting.",
        "按唯一同名任务配对。点任一记录查看步骤。时长可能包含等待。",
      ),
    ),
  );
  return area;
}

function compareAttempts(box, view, run, current) {
  if (run.run_attempt < 2) return;
  if (current.total_count !== current.jobs.length) {
    box.append(
      make(
        "p",
        "meta",
        tr(
          "Comparison needs a complete list of current jobs.",
          "本次任务列表不完整，无法与上次对比。",
        ),
      ),
    );
    return;
  }
  const n = run.run_attempt - 1;
  const group = make("div", "compareAttempts");
  const control = make("button", "pairToggle");
  const status = make("div", "pairStatus");
  status.setAttribute("aria-live", "polite");
  const key = run.id;
  const refresh = () => {
    const previous = view.previous.get(key);
    const expanded = !!previous?.jobs && !view.collapsed.has(key);
    const pending = previous === "pending";
    // A pending fetch must not drop keyboard focus.
    control.disabled = !previous?.jobs && (waiting() || busy || !!problem);
    control.setAttribute("aria-disabled", String(pending || control.disabled));
    control.setAttribute("aria-expanded", String(expanded));
    control.textContent = pending
      ? tr("Reading attempt ", "正在读取第 ") + n + tr("…", " 次…")
      : expanded
        ? tr("Hide comparison", "收起对比")
        : tr("Compare with attempt ", "对比上次 · 第 ") + n + tr("", " 次");
    status.replaceChildren();
    if (expanded) status.append(attemptReport(view, run, previous, current));
    else if (previous === "mismatch")
      status.textContent = tr(
        "Previous jobs did not match this run and attempt.",
        "上次任务不属于指定运行或批次，未对比。",
      );
    else if (previous === "error" || previous === "limit")
      status.textContent = tr(
        "Previous jobs unavailable. Current jobs are unchanged.",
        "暂时无法获取上次记录，本次任务保持不变。",
      );
    else if (!previous)
      status.textContent = tr(
        "One more GitHub request",
        "额外查询 GitHub 一次",
      );
  };
  control.onclick = async () => {
    if (view.previous.get(key)?.jobs) {
      if (!view.collapsed.delete(key)) view.collapsed.add(key);
      refresh();
      return;
    }
    if (waiting() || busy || problem || view.previous.get(key) === "pending")
      return;
    view.previous.set(key, "pending");
    refresh();
    const hadWait = !!retryAt;
    await loadJobs(view, { ...run, run_attempt: n }, view.previous);
    if (view !== data) {
      if (waiting()) paint();
      return;
    }
    if (hadWait || retryAt || !group.isConnected) paint();
    else refresh();
  };
  group.append(control, status);
  refresh();
  box.append(group);
}
