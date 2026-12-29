function jobLink(repo, run, job, cls) {
  const a = make("a", cls, job.name || "#" + job.id);
  a.href =
    "https://github.com/" + repo + "/actions/runs/" + run.id + "/job/" + job.id;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

function metricsFor(items, seconds) {
  const metrics = make("div", "metrics");
  for (const [label, ms] of items) {
    const stat = make("div");
    stat.append(make("span", "", label), make("b", "", seconds(ms)));
    metrics.append(stat);
  }
  return metrics;
}

function coverage(repo, run, spans, seconds) {
  const { elapsed, start, phases, solo, overlap, gap, gaps, lanes, longest } =
    spans;
  const area = make("div", "coverage");
  area.append(
    make(
      "div",
      "limits",
      tr("Window ", "时间跨度 ") +
        seconds(elapsed) +
        "  ·  " +
        tr("Longest job ", "最长单项 ") +
        seconds(longest),
    ),
  );
  const metrics = metricsFor(
    [
      [tr("One job", "单项运行"), solo],
      [tr("2+ jobs", "并行运行"), overlap],
      [tr("Gaps", "计时空档"), gap],
    ],
    seconds,
  );
  area.append(metrics);
  if (!elapsed) return area;
  const strip = make("div", "phaseStrip");
  strip.setAttribute("aria-hidden", "true");
  for (const phase of phases) {
    const mark = make("span", "phase" + phase.level);
    mark.style.width = ((phase.end - phase.start) / elapsed) * 100 + "%";
    strip.append(mark);
  }
  area.append(strip);
  if (!gaps.length) return area;

  const panel = make("div", "gapPanel");
  const controls = make("div", "gapControls");
  const title = make("b");
  const select = make("select");
  select.setAttribute(
    "aria-label",
    tr("Inspect gap by duration", "按时长查看空档"),
  );
  gaps.forEach((item, i) => {
    const option = make(
      "option",
      "",
      i + 1 + " / " + gaps.length + " · " + seconds(item.length),
    );
    option.value = String(i);
    select.append(option);
  });
  controls.append(title);
  if (gaps.length > 1) controls.append(select);
  const bounds = make("div", "gapBounds");
  bounds.setAttribute("aria-live", "polite");
  const choose = () => {
    const index = Number(select.value),
      item = gaps[index];
    title.textContent =
      (index === 0 ? tr("Longest gap", "最长空档") : tr("Gap", "计时空档")) +
      " · " +
      seconds(item.length);
    for (const [i, phase] of phases.entries()) {
      strip.children[i].classList.toggle(
        "selected",
        phase.level === 0 && phase.start - start === item.from,
      );
    }
    bounds.replaceChildren();
    for (const [which, at, text] of [
      [item.before, item.from, tr("Ended", "结束")],
      [item.after, item.to, tr("Started", "开始")],
    ]) {
      const row = make("div");
      row.append(
        make("span", "", text + " +" + seconds(at)),
        jobLink(repo, run, lanes[which].job, ""),
      );
      bounds.append(row);
    }
  };
  select.onchange = choose;
  choose();
  panel.append(
    controls,
    bounds,
    make(
      "div",
      "gapNote",
      tr(
        "No timed job covers this interval. Open the adjacent job logs to investigate.",
        "这段时间没有计时任务覆盖，点开前后任务的日志可进一步核对。",
      ),
    ),
  );
  area.append(panel);
  return area;
}

function cancellationNote(lanes) {
  const indices = lanes.flatMap(({ job }, i) =>
    job.conclusion === "cancelled" && !job.steps?.length ? [i + 1] : [],
  );
  if (!indices.length) return "";
  return (
    tr("Cancelled without step records · ", "已取消且无步骤记录 · ") +
    indices.join(", ") +
    tr(
      ". The timeline includes these spans, but they do not prove a runner started.",
      "。时间线包含对应时段，无法据此确认执行机器已启动。",
    )
  );
}

function drawLanes(box, repo, run, result) {
  const spans = jobSpans(result.jobs);
  const prior = result.jobs.filter(earlierJob).length;
  if (prior)
    box.append(
      make(
        "p",
        "partial",
        tr("Earlier results excluded from timing", "未计入耗时的早期结果") +
          " · " +
          prior +
          tr(
            ". These jobs finished before their retry records were created.",
            "。这些任务在本次重跑记录创建之前就已结束。",
          ),
      ),
    );
  if (!spans) {
    box.append(
      make(
        "p",
        "meta",
        tr(
          "No completed job with usable start and end times.",
          "暂无起止时间完整的已结束任务。",
        ),
      ),
    );
    return;
  }
  const { start, elapsed, overlap, longest, lanes } = spans;
  const seconds = (ms) => ms / 1000 + tr(" s", " 秒");
  const section = make("section", "lanes");
  const top = make("div", "spanHead");
  const n = result.total_count;
  top.append(
    make("b", "", tr("Job timeline", "任务时间线")),
    make(
      "span",
      "",
      lanes.length + " / " + (n ?? "?") + tr(" timed", " 项有时间记录"),
    ),
  );
  section.append(top);
  const notice = cancellationNote(lanes);
  if (notice) section.append(make("p", "partial", notice));
  if (result.jobs.length === n) {
    section.append(coverage(repo, run, spans, seconds));
  } else {
    section.append(
      metricsFor(
        [
          [tr("Window", "时间跨度"), elapsed],
          [tr("Overlap", "重叠时间"), overlap],
          [tr("Longest", "最长单项"), longest],
        ],
        seconds,
      ),
    );
  }
  const drawn = make("div", "tracks");
  const rest = make("details");
  if (lanes.length > 6)
    rest.append(
      make(
        "summary",
        "",
        tr("More timed jobs", "其余有时间记录的任务") +
          " (" +
          (lanes.length - 6) +
          ")",
      ),
    );
  lanes.forEach(({ job, start: at, length }, i) => {
    const row = make("div", "lane");
    const a = jobLink(repo, run, job, "");
    const person = make("canvas", "worker");
    person.setAttribute("aria-hidden", "true");
    avatar(person, [4, 1, 5, 3, 7, 2][i % 6]);
    a.prepend(person);
    const group = indexOfRun(job);
    const status = job.conclusion || job.status;
    const title = make("div", "laneTitle");
    title.append(
      a,
      make(
        "span",
        "",
        zh && Object.hasOwn(labelsCN, status) ? labelsCN[status] : status,
      ),
    );
    const track = make("div", "rail");
    const bar = make("span", "ink");
    bar.style.backgroundColor = ["#3187d0", "#bd4a27", "#17816a", "#736d91"][
      group
    ];
    bar.style.left =
      "min(calc(100% - 2px), " + ((at - start) / (elapsed || 1)) * 100 + "%)";
    bar.style.width = (length / (elapsed || 1)) * 100 + "%";
    track.append(bar);
    const times = make("div", "laneTime");
    times.append(
      make("span", "", "+" + seconds(at - start)),
      make("b", "", seconds(length)),
    );
    if (length === longest && longest > 0) times.classList.add("longest");
    row.append(title, track, times);
    (i < 6 ? drawn : rest).append(row);
  });
  section.append(drawn);
  if (lanes.length > 6) section.append(rest);
  section.append(
    make(
      "p",
      "meta",
      tr(
        "Offsets start at the first timed job. Overlap counts time with 2+ jobs once. Recorded spans can include waiting.",
        "从首项开始计时。两项或以上重叠的时段只统计一次。记录时长可能包含等待。",
      ),
    ),
  );
  if (lanes.length !== n)
    section.append(
      make(
        "p",
        "partial",
        tr(
          "Only the timed jobs shown are included. Open, skipped or missing jobs are excluded.",
          "仅统计列出的时间段，未结束、已跳过或缺少记录的任务不计入。",
        ),
      ),
    );
  if (!problem && !busy)
    section.append(timelineMarkdown(spans, n, result.jobs.length === n, prior));
  box.append(section);
}

// Give each lane an ordinal and use relative times only. No API strings,
// absolute times, workflow IDs or links are copied into the Markdown.
function timelineMarkdown(
  { start, elapsed, overlap, lanes, solo, gap, gaps },
  total,
  complete,
  prior,
) {
  const sec = (ms) => ms / 1000 + tr(" s", " 秒");
  const lines = [
    tr(
      "**Pixel Crew · GitHub Actions timeline**",
      "**Pixel Crew · GitHub Actions 时间线**",
    ),
    "",
    lanes.length +
      "/" +
      (total ?? "?") +
      tr(" timed jobs", " 项有时间记录") +
      " · " +
      tr("Window ", "跨度 ") +
      sec(elapsed) +
      " · " +
      tr("Overlap ", "重叠 ") +
      sec(overlap),
    "",
    tr(
      "| Job | Start (s) | End (s) | Duration (s) |",
      "| 任务 | 开始（秒） | 结束（秒） | 耗时（秒） |",
    ),
    "| --- | ---: | ---: | ---: |",
    ...lanes.map(
      ({ start: at, end, length }, i) =>
        "| " +
        [i + 1, (at - start) / 1000, (end - start) / 1000, length / 1000].join(
          " | ",
        ) +
        " |",
    ),
    "",
    tr(
      "Relative to the first timed job. Overlap counts time with 2+ jobs once. Spans can include waiting.",
      "相对首项的开始时间。两项及以上重叠的时段只计一次，时长可能包含等待。",
    ),
  ];
  const notice = cancellationNote(lanes);
  if (notice) lines.push("", notice);
  if (complete) {
    lines.push(
      "",
      tr("One job ", "单项运行 ") +
        sec(solo) +
        " · " +
        tr("No timed job ", "计时空档 ") +
        sec(gap),
    );
    if (gaps.length) {
      const first = gaps[0];
      lines.push(
        "",
        tr("Longest gap", "最长空档") +
          " · " +
          sec(first.length) +
          " (" +
          first.from / 1000 +
          " → " +
          sec(first.to) +
          ") · " +
          tr("Job ", "任务 ") +
          (first.before + 1) +
          " → " +
          tr("Job ", "任务 ") +
          (first.after + 1),
      );
    }
  }
  if (prior)
    lines.push(
      "",
      tr("Earlier results excluded from timing", "未计入耗时的早期结果") +
        " · " +
        prior,
    );
  if (lanes.length !== total)
    lines.push(
      "",
      tr(
        "Partial view. Only jobs with complete timing are included.",
        "仅统计部分任务，限起止时间完整的记录。",
      ),
    );
  const panel = make("details", "exportTimeline");
  const label = tr("Preview anonymous Markdown", "预览匿名 Markdown");
  const output = make("textarea");
  output.setAttribute("aria-label", label);
  output.readOnly = true;
  output.spellcheck = false;
  output.value = lines.join("\n");
  const copy = make("button", "", tr("Copy Markdown", "复制 Markdown"));
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(output.value);
      copy.textContent = tr("Copied", "已复制");
    } catch {
      output.focus();
      output.select();
      copy.textContent = tr("Selected · copy manually", "已选中，请手动复制");
    }
  };
  panel.append(
    make("summary", "", label),
    make(
      "p",
      "meta",
      tr(
        "Job numbers follow the chart order. Only counts, relative times and timing caveats are included. Nothing is posted.",
        "按图中顺序编号，只含数量、相对时间和计时说明。复制后不会自动发布。",
      ),
    ),
    output,
    copy,
  );
  return panel;
}
