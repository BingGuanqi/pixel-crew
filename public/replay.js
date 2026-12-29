import { replayDuration } from "./timing.js";
import { avatar } from "./art.js";

// Time is measured from job start. Calls use half-open intervals, so a
// handoff at one instant never counts both workers as active.
export function callsAt(calls, ms) {
  return calls.filter((c) => c.start <= ms && ms < c.end);
}

export function replayPlan({ rows }) {
  const calls = rows
    .flatMap((row, lane) =>
      row.map(([start, end], index) => ({
        lane,
        index,
        start,
        end,
        duration: end - start,
      })),
    )
    .sort((a, b) => a.start - b.start || a.lane - b.lane || a.index - b.index);
  let peak = 0,
    atPeak = null,
    longest = calls[0];
  for (const call of calls) {
    const n = callsAt(calls, call.start).length;
    if (n > peak) {
      peak = n;
      atPeak = call.start;
    }
    if (call.duration > longest.duration) longest = call;
  }
  return { calls, peak, atPeak, longest };
}

// One stop per timestamp, even when calls start and end together.
// Include both ends of the job so a quiet lead-in or tail remains visible.
export function replayStops(calls, elapsed) {
  return [
    ...new Set([0, ...calls.flatMap((c) => [c.start, c.end]), elapsed]),
  ].sort((a, b) => a - b);
}

export function replayWindow(stops, position) {
  const i = stops.findLastIndex((time) => time <= position);
  const start = stops[i];
  return {
    start,
    end: stops[i + 1] ?? start,
    previous: position === start ? stops[i - 1] : start,
    next: stops[i + 1],
  };
}

const alias = (i) => String.fromCharCode(65 + i);
const seconds = (ms) => (ms / 1000).toFixed(3) + " s";

// This view is local. The downloadable canvas uses only the anonymous
// trace, never this DOM, the employee list, or the playback position.
export function mountReplay(
  root,
  trace,
  people,
  english,
  initial = 0,
  onFrame,
) {
  const tr = (zh, en) => (english ? en : zh);
  const { elapsed, overlap, rows } = trace;
  const { calls, peak, atPeak, longest } = replayPlan(trace);
  const duration = replayDuration(elapsed);
  const stops = replayStops(calls, elapsed);
  function node(tag, parent, cls, label) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label !== undefined) el.textContent = label;
    parent.append(el);
    return el;
  }
  function button(parent, key, cls) {
    const el = node("button", parent, cls);
    el.type = "button";
    el.dataset.replay = key;
    return el;
  }
  const personName = (i) => people[i]?.name || tr("员工 ", "Agent ") + (i + 1);
  const header = node("div", root, "replayHead");
  const play = button(header, "play", "replayPlay");
  const clock = node("div", header, "replayClock");
  const now = node("b", clock);
  node("span", clock, "", " / " + seconds(elapsed));
  const scrub = node("input", root, "replayScrub");
  scrub.type = "range";
  scrub.min = 0;
  scrub.max = elapsed;
  scrub.step = 1;
  scrub.dataset.replay = "seek";
  scrub.setAttribute(
    "aria-label",
    tr("定位到交付前的相对时间", "Time since job start"),
  );
  const nav = node("div", root, "replayNav");
  function step(key, symbol, label) {
    const el = button(nav, key, "replayStep");
    el.textContent = symbol;
    el.title = label;
    el.setAttribute("aria-label", label);
    el.onclick = () => {
      const at = replayWindow(stops, position)[key];
      if (at !== undefined) seek(at);
    };
    return el;
  }
  const previous = step(
    "previous",
    "‹",
    tr("上一个时间点", "Previous call boundary"),
  );
  const segment = node("div", nav, "replaySegment");
  segment.title = tr(
    "这一时段内的活跃人数和时段长度",
    "Active agents and duration of this interval",
  );
  const readout = node("div", segment, "replayState");
  const interval = node("div", segment, "replayInterval");
  const next = step("next", "›", tr("下一个时间点", "Next call boundary"));
  const announcement = node("span", root, "replayAnnounce");
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-atomic", "true");

  const lanes = rows.map((row, i) => {
    const employee = people[i];
    const lane = button(root, "lane" + i, "replayLane");
    lane.style.setProperty(
      "--lane",
      ["#c2abff", "#8df1d3", "#8ecaff", "#ffbf86", "#ffa6c8"][i],
    );
    const name = personName(i);
    const sprite = node("canvas", lane);
    sprite.setAttribute("aria-hidden", "true");
    avatar(sprite, employee?.avatar ?? i);
    const label = node("span", lane, "replayLabel");
    const title = node("strong", label);
    const code = node("span", title, "replayAlias", alias(i));
    code.title = tr("导出代号 ", "Export ID ") + alias(i);
    title.append(" ", name);
    const total = row.reduce((sum, [start, end]) => sum + (end - start), 0);
    const summary = node(
      "span",
      label,
      "",
      "×" + row.length + " · " + seconds(total),
    );
    const track = node("span", lane, "replayTrack");
    track.setAttribute("aria-hidden", "true");
    const detail = node("span", lane, "replayInfo");
    const labels = row.map(
      ([start, end], index) =>
        alias(i) +
        (index + 1) +
        "　" +
        seconds(start) +
        " – " +
        seconds(end) +
        " · " +
        seconds(end - start),
    );
    let hovered;
    function display(call) {
      const info = labels[hovered ?? call?.index] ?? "";
      if (detail.textContent !== info) detail.textContent = info;
    }
    for (const [index, [start, end]] of row.entries()) {
      const bar = node("span", track);
      bar.title = labels[index];
      bar.onpointerenter = (e) => {
        if (e.pointerType === "touch") return;
        hovered = index;
        display();
      };
      bar.onpointerleave = () => {
        hovered = undefined;
        paint(position);
      };
      bar.onclick = (event) => {
        event.stopPropagation();
        seek(start, { lane: i, index });
      };
      bar.style.left = (100 * start) / elapsed + "%";
      bar.style.width = (100 * (end - start)) / elapsed + "%";
    }
    lane.title = tr(
      "跳到此员工的下一次调用",
      "Jump to this employee’s next call",
    );
    lane.setAttribute(
      "aria-label",
      name +
        " · " +
        code.title +
        " · " +
        summary.textContent +
        " · " +
        lane.title,
    );
    lane.setAttribute("aria-description", labels.join(". "));
    lane.onclick = () => {
      const index = Math.max(
        0,
        row.findIndex(([start]) => start > position),
      );
      seek(row[index][0], { lane: i, index });
    };
    return { lane, display };
  });
  const metrics = node("div", root, "replayMetrics");
  const parallel = button(metrics, "parallel", "replayMetric");
  node("span", parallel, "", tr("并行时间", "Parallel time"));
  node("strong", parallel, "", seconds(overlap));
  parallel.disabled = peak < 2;
  node(
    "span",
    parallel,
    "",
    peak < 2
      ? tr("无重叠", "No overlap")
      : (english ? "Peak · " + peak + " agents" : "峰值 " + peak + " 人并行") +
          " ↗",
  );
  parallel.onclick = () => seek(atPeak);
  const slow = button(metrics, "longest", "replayMetric");
  node("span", slow, "", tr("最长单次调用", "Longest call"));
  node("strong", slow, "", seconds(longest.duration));
  node(
    "span",
    slow,
    "",
    personName(longest.lane) +
      " · " +
      alias(longest.lane) +
      (longest.index + 1) +
      " ↗",
  );
  slow.onclick = () => seek(longest.start, longest);
  node(
    "div",
    root,
    "replayHint",
    tr(
      "左右按钮逐段跳转。悬停在色条上预览，点色条定位。点姓名切换调用，字母对应导出代号。整单回放约 " +
        Math.round(duration / 1000) +
        " 秒。",
      "Step with the arrows. Hover over a bar to inspect it or click to jump. Select a name to cycle through calls. Letters match exports. Replay takes about " +
        Math.round(duration / 1000) +
        " seconds.",
    ),
  );
  let position = 0,
    frame = 0;
  function paint(ms, inspect) {
    position = Math.min(elapsed, Math.max(0, Math.round(ms)));
    scrub.value = position;
    now.textContent = seconds(position);
    root.style.setProperty("--cursor", (100 * position) / elapsed + "%");
    const active = callsAt(calls, position);
    onFrame?.(position, active, inspect);
    const range = replayWindow(stops, position);
    const length = range.end - range.start;
    const state =
      position === elapsed
        ? tr("已交付", "Delivered")
        : active.length
          ? tr(active.length + " 人调用中", active.length + " active")
          : tr("无模型调用", "No calls");
    const total = tr(
      "共 " + calls.length + " 次调用",
      calls.length + (calls.length === 1 ? " call" : " calls"),
    );
    const text =
      state +
      " · " +
      (position === elapsed
        ? total
        : length < 1000
          ? length + " ms"
          : seconds(length));
    const bounds =
      position === elapsed
        ? seconds(elapsed)
        : (range.start / 1000).toFixed(3) + " – " + seconds(range.end);
    if (readout.textContent !== text) readout.textContent = text;
    if (interval.textContent !== bounds) {
      interval.textContent = bounds;
      segment.dataset.mode =
        active.length >= 2 ? "parallel" : active.length ? "solo" : "gap";
    }
    if (previous.getAttribute("aria-disabled") !== String(position === 0))
      previous.setAttribute("aria-disabled", String(position === 0));
    if (next.getAttribute("aria-disabled") !== String(position === elapsed))
      next.setAttribute("aria-disabled", String(position === elapsed));
    const description =
      seconds(position) +
      " · " +
      text +
      " " +
      active.map((c) => personName(c.lane) + " #" + (c.index + 1)).join(", ");
    scrub.setAttribute("aria-valuetext", description);
    lanes.forEach(({ lane, display }, i) => {
      const call = active.find((c) => c.lane === i);
      lane.classList.toggle("isCalling", !!call);
      display(call);
    });
  }
  function stop() {
    document.removeEventListener("visibilitychange", stop);
    cancelAnimationFrame(frame);
    frame = 0;
    play.textContent =
      position === elapsed ? tr("↻ 重播", "↻ Replay") : tr("▶ 播放", "▶ Play");
  }
  function seek(ms, inspect) {
    paint(ms, inspect);
    stop();
    if (nav.contains(document.activeElement))
      announcement.textContent = scrub.getAttribute("aria-valuetext");
  }
  scrub.oninput = () => seek(scrub.valueAsNumber);
  play.onclick = () => {
    if (frame) return stop();
    document.addEventListener("visibilitychange", stop);
    if (position === elapsed) paint(0);
    const from = position,
      start = performance.now();
    play.textContent = tr("Ⅱ 暂停", "Ⅱ Pause");
    function tick(time) {
      if (
        !root.isConnected ||
        !root.closest("details")?.open ||
        document.hidden
      )
        return stop();
      paint(from + (Math.max(0, time - start) / duration) * elapsed);
      if (position >= elapsed) return stop();
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  };
  seek(initial);
  return stop;
}

// Each column is an equal slice of the whole delivery. Sum intersection
// lengths so touching calls can fill a slice without implying a gap.
function ribbon(row, elapsed) {
  const width = 24;
  return Array.from({ length: width }, (_, i) => {
    const left = elapsed * i;
    const right = left + elapsed;
    const busy = row.reduce(
      (total, [a, b]) =>
        total +
        Math.max(0, Math.min(right, b * width) - Math.max(left, a * width)),
      0,
    );
    return busy === elapsed ? "#" : busy ? "+" : ".";
  }).join("");
}

// Consume only timing()'s numeric output. Never serialize the job or scrape
// the local replay, which shows employee names and avatars.
function report(trace, english) {
  const { elapsed, overlap, rows, count } = trace;
  const { calls } = replayPlan(trace);
  const ms = (n) => (n / 1000).toFixed(3);
  const title = english
    ? count +
      (count === 1 ? " model call" : " model calls") +
      " · " +
      seconds(elapsed) +
      " to delivery · " +
      seconds(overlap) +
      " in parallel"
    : count +
      " 次模型调用 · 交付用时 " +
      ms(elapsed) +
      " 秒 · 并行 " +
      ms(overlap) +
      " 秒";
  return {
    title,
    chart: rows.map((row, i) => alias(i) + "  " + ribbon(row, elapsed)),
    legend: english
      ? "Each row is one agent. `#` full interval · `+` partial · `.` no call. Times below are seconds from job start."
      : "每行代表一名员工。`#` 全段调用 · `+` 部分时段调用 · `.` 无调用。下表从工单开始计时，单位为秒。",
    headings: english
      ? ["Call", "Start", "End", "Duration"]
      : ["调用", "开始", "结束", "耗时"],
    entries: calls.map((c) => [
      alias(c.lane) + (c.index + 1),
      ms(c.start),
      ms(c.end),
      ms(c.duration),
    ]),
    note: english
      ? "Parallel time counts each instant with two or more active calls once. Delivery excludes queueing and human review."
      : "并行时间只统计至少两次调用同时进行的时段，重叠部分只算一次。交付用时不含排队和人工验收。",
  };
}

function serialize({ title, chart, legend, headings, entries, note }) {
  const row = (cells) => "| " + cells.join(" | ") + " |";
  return [
    "<details>",
    "<summary>" + title + "</summary>",
    "",
    "```text",
    ...chart,
    "```",
    "",
    legend,
    "",
    row(headings),
    "| --- | ---: | ---: | ---: |",
    ...entries.map(row),
    "",
    note,
    "",
    "</details>",
    "",
  ].join("\n");
}

export function timingMarkdown(trace, english) {
  return serialize(report(trace, english));
}

export function prepareMarkdown(panel, trace, english) {
  const source = panel.querySelector("textarea");
  const data = report(trace, english);
  const markdown = serialize(data);
  const preview = panel.querySelector(".mdPreview");
  function append(parent, tag, text) {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    parent.append(item);
    return item;
  }
  append(preview, "strong", data.title);
  const chart = append(preview, "div");
  for (const line of data.chart) append(chart, "code", line);
  append(preview, "small", data.legend.replaceAll("`", ""));
  const table = append(preview, "table");
  table.setAttribute("aria-label", data.title);
  const head = append(append(table, "thead"), "tr");
  for (const heading of data.headings)
    append(head, "th", heading).scope = "col";
  const body = append(table, "tbody");
  for (const entry of data.entries) {
    const row = append(body, "tr");
    for (const value of entry) append(row, "td", value);
  }
  append(preview, "small", data.note);
  source.value = markdown;
  panel.querySelector("a").href =
    "data:text/markdown;charset=utf-8," + encodeURIComponent(markdown);
  const status = panel.querySelector('[role="status"]');
  panel.querySelector("button").onclick = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      status.textContent = english
        ? "Copied. Paste into a GitHub draft and check Preview."
        : "已复制。粘贴到 GitHub 草稿后可点 Preview 检查。";
    } catch {
      if (!panel.isConnected || !panel.open) return;
      source.closest("details").open = true;
      source.focus();
      source.select();
      status.textContent = english
        ? "Clipboard unavailable. Copy the selected text manually or download the file."
        : "无法访问剪贴板。请手动复制选中的内容，或下载文件。";
    }
  };
}
