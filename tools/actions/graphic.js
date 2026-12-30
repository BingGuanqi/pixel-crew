// Generate on demand from the selected attempt. The SVGs and the optional
// public link stay separate so both image files can be shared on their own.
function graphicPanel({ jobs, total_count }, spans, link) {
  const panel = make("details", "graphic");
  panel.append(
    make("summary", "", tr("Make a README animation", "生成 README 动画")),
  );
  panel.ontoggle = () => {
    if (!panel.open) return;
    panel.ontoggle = null;
    const unavailable = (reason) => panel.append(make("p", "", reason));
    if (total_count !== jobs.length)
      return unavailable(
        tr("A complete job list is required.", "需要完整的任务列表。"),
      );
    if (
      !spans?.elapsed ||
      jobs.some((j) => j.status !== "completed") ||
      spans.lanes.length !==
        jobs.filter((j) => j.conclusion !== "skipped" && !earlierJob(j)).length
    )
      return unavailable(
        tr(
          "The attempt needs finished jobs with valid times and a positive window.",
          "需要已结束的任务、有效的起止时间和大于零的时间跨度。",
        ),
      );
    const steps = stepCoverage(spans.lanes);
    if (!steps)
      return unavailable(
        tr(
          "Some step times are missing or invalid.",
          "部分步骤缺少有效的起止时间。",
        ),
      );
    const svg = replaySvg(spans, steps, zh);
    if (!svg)
      return unavailable(
        tr(
          "This run exceeds 2,000 merged intervals.",
          "本次运行合并后的区间超过 2,000 个。",
        ),
      );
    const files = replayFiles(svg, zh);
    const motion = "pixel-crew.svg",
      still = "pixel-crew-still.svg";
    const imageURL = (name) =>
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(files[name]);
    const sheet = make("div", "sheet");
    const img = make("img");
    img.alt = tr("Recorded steps by job", "各任务的步骤记录");
    sheet.append(img);
    const downloads = make("div", "downloads");
    const toggle = make("button");
    const save = (file, label) => {
      const a = make("a", "", label);
      a.download = file;
      a.href = imageURL(file);
      return a;
    };
    const animated = save(motion, tr("Animated SVG ↓", "动画 SVG ↓"));
    const fixed = save(still, tr("Still SVG ↓", "静态 SVG ↓"));
    downloads.append(toggle, animated, fixed);
    function display(play) {
      img.src = play ? animated.href : fixed.href;
      toggle.textContent = play
        ? tr("Show still", "查看静态图")
        : tr("▶ Play 14s loop", "▶ 循环播放 14 秒");
      toggle.onclick = () => display(!play);
    }
    display(!matchMedia("(prefers-reduced-motion: reduce)").matches);
    const seconds = (ms) => ms / 1000 + tr(" s", " 秒");
    panel.append(
      make(
        "p",
        "",
        tr("Step coverage ", "步骤覆盖 ") +
          seconds(steps.covered) +
          tr(" · Cross-job overlap ", " · 跨任务重叠 ") +
          seconds(steps.overlap) +
          tr(" · No step recorded ", " · 无步骤记录 ") +
          seconds(spans.elapsed - steps.covered),
      ),
      sheet,
      downloads,
      make(
        "p",
        "",
        tr(
          "Gray shows job spans, including waits. Color shows recorded steps within each span. Only job numbers and relative timings are in the SVGs.",
          "灰色是含等待的任务跨度，彩色是跨度内有记录的步骤。SVG 仅含任务序号和相对时间。",
        ),
      ),
    );
    if (steps.clipped)
      panel.append(
        make(
          "p",
          "",
          tr(
            "Steps outside job times were clipped.",
            "超出任务起止时间的步骤已裁剪。",
          ),
        ),
      );
    panel.append(
      make(
        "p",
        "",
        tr(
          "Save both SVGs next to your README, then paste this snippet. Readers who prefer reduced motion get the still.",
          "把两张 SVG 保存在 README 同目录，再粘贴下方代码。偏好减少动态效果的读者会看到静态图。",
        ),
      ),
    );
    const field = make("textarea");
    field.readOnly = true;
    field.rows = 4;
    field.setAttribute("aria-label", tr("README snippet", "README 嵌入代码"));
    const copy = make("button", "", tr("Copy snippet", "复制嵌入代码"));
    const feedback = make("span");
    feedback.setAttribute("role", "status");
    const snippet = files["embed.md"];
    field.value = snippet;
    if (link) {
      const label = make(
        "label",
        "",
        tr(
          "Link the image to this public board. Includes the repository and IDs.",
          "点图打开本次公开看板。链接包含仓库名和编号。",
        ),
      );
      const check = make("input");
      check.type = "checkbox";
      check.onchange = () => {
        field.value = check.checked
          ? "[" + snippet.replace(/\n */g, "") + "](" + link.href + ")\n"
          : snippet;
        fitField(field);
        feedback.textContent = "";
      };
      label.prepend(check);
      panel.append(label);
    }
    copyOnClick(copy, field, feedback);
    panel.append(field, copy, feedback);
    fitField(field);
  };
  return panel;
}
