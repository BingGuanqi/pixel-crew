// The static program and the numeric job data live in separate elements.
// Saving a file never copies data from a previously opened set.
const program = document.currentScript.textContent.trim();
let batch = [recording],
  baseline = 0,
  selected = 0,
  badFile = 0;
const number = (i) => String(i + 1).padStart(2, "0");
function savePlayer(all) {
  const data = [
    all ? selected : 0,
    all ? baseline : 0,
    (all ? batch : [current]).map(({ elapsed, rows }) => [elapsed, rows]),
  ];
  const payload = JSON.stringify(data);
  if (!/^[0-9,\[\]]+$/.test(payload))
    throw Error("Expected only relative times");
  const page = shell
    .replace("/* job data */", payload)
    .replace("/* player code */", () => program);
  const url = URL.createObjectURL(
    new Blob([page], { type: "text/html;charset=utf-8" }),
  );
  save("html", url, all ? "pixel-crew-jobs" : "pixel-crew-replay");
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function openSet(data) {
  if (data) {
    [selected, baseline] = data;
    batch = data[2].map(([elapsed, rows]) =>
      timing({
        startedAt: 0,
        deliveredAt: elapsed,
        calls: rows.flatMap((row, i) =>
          row.map(([start, end]) => ({ i, start, end })),
        ),
      }),
    );
    current = batch[selected];
  }
  render();
}
function selectSet(reports, index = 0) {
  batch = reports;
  baseline = 0;
  selected = index;
  replaceTrace(batch[selected]);
  if (batch.length > 1) {
    const card = byId("collection");
    card.scrollIntoView({ block: "start" });
    byId("jobs").children[selected].focus({ preventScroll: true });
  }
}
function drawSet() {
  const size = batch.length;
  const examples = batch[0] === recording;
  const many = size > 1;
  byId("collection").hidden = !many;
  const target = many ? document.querySelector(".setLine") : byId("openBar");
  if (byId("pickSet").parentElement !== target) target.append(byId("pickSet"));
  byId("compare").hidden = !examples || many;
  set("compare", tr("对比两次交付", "Compare two jobs"));
  set("pickSet", tr("打开 1–24 份 .md", "Open 1–24 .md files"));
  set("html", tr("单张 HTML", "Single HTML"));
  const jobs = byId("jobs");
  jobs.replaceChildren();
  if (!many) return;
  set(
    "setName",
    examples
      ? tr("两次真实交付", "Two recorded deliveries")
      : tr("工单对比", "Compare jobs"),
  );
  const calls = batch.reduce((sum, t) => sum + t.count, 0);
  set(
    "setCounts",
    tr(
      size + " 张工单 · " + calls + " 次模型调用",
      size + " jobs · " + calls + " calls",
    ),
  );
  jobs.classList.toggle("compact", size <= 4);
  const max = Math.max(...batch.map((t) => t.elapsed));
  batch.forEach(({ elapsed, overlap }, i) => {
    const button = document.createElement("button");
    button.setAttribute("aria-pressed", String(i === selected));
    if (i === baseline) button.className = "base";
    const label =
      tr("工单 ", "Job ") +
      number(i) +
      (i === baseline ? tr(" · 基准", " · Base") : "") +
      " · " +
      format(elapsed) +
      tr(" · 并行 ", " · overlap ") +
      format(overlap);
    button.title = label;
    button.setAttribute("aria-label", label);
    const bars = document.createElement("span");
    bars.className = "height";
    for (const value of [elapsed - overlap, overlap]) {
      const segment = document.createElement("i");
      segment.style[size <= 4 ? "width" : "height"] = (100 * value) / max + "%";
      bars.append(segment);
    }
    if (size <= 4) {
      const caption = document.createElement("span");
      const value = document.createElement("b");
      value.textContent = format(elapsed);
      caption.append(number(i), value);
      button.append(caption, bars);
    } else button.append(bars, number(i));
    button.onclick = () => {
      if (i === selected) return;
      selected = i;
      // A selection inside the set should not replace an unsubmitted paste.
      current = batch[i];
      screenPanel.open = true;
      render();
      jobs.children[i].focus({ preventScroll: true });
    };
    jobs.append(button);
  });
  drawDifference();
  set("pin", tr("设为基准", "Set as base"));
  byId("pin").disabled = selected === baseline;
  set(
    "saveAll",
    tr("导出全部 " + size + " 张 · HTML", "Save all " + size + " · HTML"),
  );
  set("clearSet", tr("返回首页实录", "Reset to README"));
  set(
    "setTip",
    tr(
      "彩条表示交付用时，绿色表示多人并行。导出整组会保留每张工单的时间数据，分享前请核对。",
      "Bars show delivery time. Green shows overlap. Check all jobs before sharing the file.",
    ),
  );
  set(
    "source",
    (examples ? tr("实录 ", "Recording ") : tr("工单 ", "Job ")) +
      number(selected),
  );
  if (examples) {
    set(
      "context",
      tr(
        "两次任务都要求质量组写两行新手指引。耗时无法说明答案质量，也不能判断差异原因。",
        "Both jobs asked for a two-line onboarding tip. Timing cannot explain the difference or rate either answer.",
      ),
    );
  }
}
function drawDifference() {
  const diff = byId("difference");
  diff.replaceChildren();
  const base = batch[baseline];
  const label = document.createElement("span");
  label.textContent =
    tr("工单 ", "Job ") +
    number(selected) +
    (selected === baseline
      ? tr(" · 当前基准", " · Base")
      : tr(" 对比基准 ", " vs base ") + number(baseline));
  diff.append(label);
  for (const key of ["elapsed", "overlap"]) {
    const cell = document.createElement("span");
    const delta = current[key] - base[key];
    const difference =
      delta === 0
        ? tr("相同", "same")
        : (delta > 0 ? "+" : "−") + format(Math.abs(delta));
    cell.append(
      document.createElement("i"),
      key === "elapsed" ? tr("交付 ", "Delivery ") : tr("并行 ", "Overlap "),
      format(current[key]),
      selected === baseline ? "" : " (" + difference + ")",
    );
    diff.append(cell);
  }
}
async function loadFiles(event) {
  const files = Array.from(event.target.files);
  if (!files.length) return;
  const id = ++revision;
  event.target.value = "";
  if (files.length > 24) return status("many");
  const reports = [];
  for (const [i, file] of files.entries()) {
    if (file.size > maxBytes) return status("size", i + 1);
    let raw;
    try {
      raw = await file.text();
    } catch {
      if (id === revision) status("failed", i + 1);
      return;
    }
    if (id !== revision) return;
    const trace = readReport(raw);
    if (!trace) return status("invalid", i + 1);
    reports.push(trace);
  }
  selectSet(reports, reports.length - 1);
}
