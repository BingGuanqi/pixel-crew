const el = (id) => document.getElementById(id);
function set(id, text) {
  const node = el(id);
  if (node.textContent !== String(text)) node.textContent = text;
}
let en = !(
    location.hash === "#zh" ||
    (location.hash !== "#en" && /^zh/i.test(navigator.language))
  ),
  data = null,
  loading = null,
  issue = "",
  filter = -1,
  chosen = -1,
  position = 0,
  frame = null,
  previewURL = "",
  revision = 0;
const t = (cn, eng) => (en ? eng : cn);
const names = () => motionGroups(en);
const inks = motionColors;
const secs = (ms) => (ms / 1000).toFixed(3) + "s";
const lengthOf = (s) => s.b - s.a;
const at = (s, ms) => s.a <= ms && ms < s.b;
const hot = (ms) => data.spans.filter((s) => at(s, ms));
const indexes = [0, 1, 2, 3, 4];
const counts = (spans) =>
  indexes.map((i) => spans.filter((s) => s.g === i).length);
const faces = motionFaces;
const desksUI = indexes.map((i) => {
  const b = document.createElement("button"),
    c = document.createElement("canvas");
  c.width = c.height = 64;
  b.className = "desk";
  b.append(c, document.createElement("span"));
  el("room").append(b);
  b.onclick = () => chooseGroup(filter === i ? -1 : i);
  return b;
});
skyline(el("sky"));
function message() {
  const messages = {
    unavailable: t(
      "已停止跟随。请重新选择可读取的 JSONL 文件。",
      "Stopped following. Choose a readable JSONL file again.",
    ),
    shorter: t(
      "文件变短，已停止跟随。请重新选择会话。",
      "File shrank. Following stopped. Select the session again.",
    ),
    card: t(
      "未读到回放数据。请用「可回放 SVG」或「动画 SVG」导出的原图，普通图片和峰值图不能载入。",
      "No replay data found. Use an original Replay SVG or Animated SVG. A still graphic or screenshot cannot be reopened.",
    ),
    size: t(
      "文件超过 32 MiB，请选择较小的会话。",
      "This file exceeds 32 MiB. Choose a smaller session.",
    ),
    many: t(
      "工具请求超过 2,000 次，请换一个会话。",
      "Over 2,000 tool requests. Choose a shorter session.",
    ),
    invalid: t(
      "无法读取。请选择 UTF-8 编码的原始 JSONL 会话。",
      "Cannot read this file. Choose the original UTF-8 JSONL session.",
    ),
    mixed: t("请只载入一个会话。", "Open one session at a time."),
    duplicate: t(
      "请求编号重复，无法可靠配对。",
      "Repeated tool ID. Cannot match results reliably.",
    ),
    empty: t(
      "没找到支持的工具记录。请使用原始 JSONL 会话文件。",
      "No supported tool records. Choose an original JSONL session.",
    ),
    unpaired: t(
      "没有能与结果配对且时间有效的工具请求。",
      "No tool request has a matching, correctly timed result.",
    ),
    reading: t("正在本机读取…", "Reading locally…"),
  };
  set(
    "status",
    issue
      ? messages[issue] +
          (data && issue !== "reading"
            ? t(" 仍显示上一份。", " Previous session retained.")
            : "")
      : "",
  );
}
function render() {
  document.documentElement.lang = en ? "en" : "zh-CN";
  set("lang", t("English", "中文"));
  set("local", t("本机离线", "Offline"));
  set(
    "open",
    data
      ? t("换一份记录", "Open another")
      : t("选择 JSONL 或 SVG", "Open JSONL or SVG"),
  );
  el("example").hidden = !!data;
  set("recording", t("查看 7 次调用实录", "Open the 7-call recording"));
  set(
    "aboutExample",
    t(
      "本机固定响应驱动 Claude Code 读取公开项目文件。只载入相对时间，不会执行工具。",
      "Claude Code read public files using a fixed local test provider. Only the recorded timings load. No tools run.",
    ),
  );
  set("reset", t("清空", "Clear"));
  el("reset").hidden = !data && !loading;
  set(
    "title",
    data
      ? (data === exampleData
          ? t("公开测试实录", "Test recording")
          : data.source === 0
            ? t("回放图", "Replay SVG")
            : data.source === 1
              ? "Codex CLI"
              : "Claude Code") +
          " · " +
          data.spans.length +
          t(
            " 次工具调用",
            " tool " + (data.spans.length === 1 ? "call" : "calls"),
          )
      : t("回放你的工具调用", "Replay your tool calls"),
  );
  set(
    "hint",
    data
      ? t(
          "点击工位筛选工具。数字是等待数 / 总数。",
          "Select a desk to filter. Desks show pending / total.",
        )
      : t(
          "拖入一份 Codex CLI 或 Claude Code 会话，或打开可回放 SVG，查看哪些工具同时在等结果。",
          "Drop a Codex CLI or Claude Code session, or a Replay SVG, to inspect overlapping requests.",
        ),
  );
  if (data?.source === 0) {
    const note =
      data === exampleData
        ? t(
            "Claude Code 本地测试 · 固定响应，未评估模型速度。",
            "Claude Code with a fixed local provider. No model speed measurement.",
          )
        : t(
            "根据图中数据重新绘制，无法验证来源。",
            "Rebuilt from embedded times. Origin unverified.",
          );
    set("hint", note + " " + el("hint").textContent);
  }
  el("guide").hidden = !!data;
  set("where", t("在哪里找会话文件？", "Where are my sessions?"));
  set(
    "guideText",
    t(
      "以上是默认目录。文件选择器中，macOS 用 ⌘ ⇧ G，Linux 用 Ctrl L 输入路径，Windows 从 %USERPROFILE% 开始。选一份原始 JSONL，不要上传或分享原文件。",
      "These are default locations. In the picker use ⌘ ⇧ G on macOS or Ctrl L on Linux. On Windows start at %USERPROFILE%. Choose one original JSONL file. Never upload or share the log.",
    ),
  );
  set(
    "privacy",
    t(
      "本页不联网、不保存会话。仅统计工具请求与结果，不展示提示词、参数、路径或返回内容。限 32 MiB、2,000 次工具请求。",
      "No network or saved sessions. Only tool requests and results are counted. Prompts, arguments, paths and outputs stay out of the view. Up to 32 MiB and 2,000 tool requests.",
    ),
  );
  followView();
  message();
  links?.render();
  for (const id of ["transport", "events", "share"]) el(id).hidden = !data;
  paint();
  if (!data) return;
  const { peak, overlap, at: peakAt, elapsed, skipped, spans } = data;
  const biggest = spans.reduce((a, b) => (lengthOf(a) >= lengthOf(b) ? a : b));
  for (const [id, title, value] of [
    ["peak", t("峰值请求数", "Peak pending"), peak],
    ["parallel", t("重叠时间", "Overlap"), secs(overlap)],
    ["longest", t("最长等待", "Longest wait"), secs(lengthOf(biggest))],
  ]) {
    el(id).firstElementChild.textContent = title;
    el(id).lastElementChild.textContent = value;
  }
  el("peak").onclick = () => jump(peakAt);
  el("parallel").disabled = !overlap;
  el("parallel").onclick = () => {
    const active = [];
    for (const s of spans) {
      if (!lengthOf(s)) continue;
      if (active.some((end) => end > s.a)) {
        jump(s.a);
        return;
      }
      active.push(s.b);
    }
  };
  el("longest").onclick = () => jump(biggest.a, spans.indexOf(biggest));
  el("clock").disabled = !elapsed;
  el("play").disabled = !elapsed;
  for (const [id, label] of [
    ["back", t("上一时间点", "Previous boundary")],
    ["next", t("下一时间点", "Next boundary")],
    ["clock", t("记录中的相对时间（毫秒）", "Relative time in milliseconds")],
    ["sort", t("排序", "Sort")],
    ["md", t("用于 README 的 Markdown", "README Markdown")],
  ]) {
    el(id).setAttribute("aria-label", label);
    el(id).title = label;
  }
  set(
    "how",
    t(
      "从首个请求计时。点上方数字可跳转。重叠时间只计算至少两个请求同时等待的区间。播放按比例缩放至 15 秒。",
      "Time starts at the first paired request. Select a metric to jump. Overlap counts each instant with two or more pending requests once. Playback scales to 15 seconds.",
    ),
  );
  set(
    "partial",
    skipped
      ? t(
          "排除了 " + skipped + " 条无法配对或计时的记录。",
          "Excluded " + skipped + " unmatched or invalid timing records.",
        )
      : "",
  );
  set("all", t("全部", "All"));
  el("sort").options[0].textContent = t("按开始时间", "Start time");
  el("sort").options[1].textContent = t("等待最长优先", "Longest first");
  set(
    "select",
    t(
      "工位按工具名分类，含失败结果。区间包含排队与记录延迟，不代表实际执行耗时或执行成功。",
      "Desks group tool names. Intervals include waiting and logging delays, including failed results. They measure neither execution time nor success.",
    ),
  );
  set(
    "shareTitle",
    t("生成 GitHub README 配图", "Make a GitHub README graphic"),
  );
  set("formatLabel", t("选择分享范围", "Choose what to share"));
  set("stillLabel", t("峰值图", "Still image"));
  set("motionLabel", t("动画 SVG", "Animated SVG"));
  set("portableLabel", t("可回放 SVG", "Replay SVG"));
  set("inspectLabel", t("检查嵌入的全部数据", "Inspect all embedded data"));
  set("snippet", t("复制 Markdown", "Copy Markdown"));
  list();
  if (el("share").open) card();
}
function shareInfo(portable) {
  el("inspect").hidden = !portable;
  if (portable) {
    set(
      "notice",
      t(
        "图片包含整份记录的每一段等待时间，即使你筛选了工位。任何人都能在工具回放 1.3 中载入原图。分享前请确认这些时间可以公开。",
        "Includes every interval, even for filtered-out desks. Anyone with the original SVG can replay it in Tool Replay 1.3. Review the timings before sharing.",
      ),
    );
    set(
      "columns",
      t(
        "每行是工具分类、开始与结束毫秒数。另含排除记录数 ",
        "Group, start and end in milliseconds. Excluded records ",
      ) + data.skipped,
    );
    set(
      "rows",
      data.spans.map((s) => [names()[s.g], s.a, s.b].join(" · ")).join("\n"),
    );
    set(
      "download",
      el("motion").checked
        ? t("保存动画 SVG", "Save animation")
        : t("保存可回放 SVG", "Save replay SVG"),
    );
    return;
  }
  set("rows", "");
  el("inspect").open = false;
  set(
    "notice",
    t(
      "预览展示整份记录的分类、次数、相对时间与峰值工位。核对后将 SVG 和 README 放在同一目录，粘贴下方 Markdown。不会自动发布。",
      "Check the categories, counts, relative timing and peak desks for the entire session. Save the SVG next to your README and paste the Markdown below. Nothing is posted.",
    ),
  );
  set("download", t("保存 SVG", "Save SVG"));
}
let buttons = [];
function list() {
  const order = data.spans
    .map((s, i) => i)
    .filter((i) => filter < 0 || data.spans[i].g === filter);
  if (el("sort").value === "duration")
    order.sort((i, j) => lengthOf(data.spans[j]) - lengthOf(data.spans[i]));
  set(
    "table",
    (filter < 0 ? t("请求与结果", "Requests and results") : names()[filter]) +
      " · " +
      order.length,
  );
  el("all").disabled = filter < 0;
  const root = el("list");
  root.replaceChildren();
  root.scrollTop = 0;
  buttons = [];
  for (const i of order) {
    const s = data.spans[i],
      b = document.createElement("button"),
      n = document.createElement("span"),
      track = document.createElement("span"),
      bar = document.createElement("i");
    b.className = "event";
    b.onclick = () => jump(s.a, i, true);
    b.setAttribute("aria-pressed", i === chosen);
    const scale = 100 / (data.elapsed || 1);
    track.className = "track";
    bar.style.cssText =
      "background:" +
      inks[s.g] +
      ";left:min(calc(100% - 2px)," +
      s.a * scale +
      "%);width:" +
      lengthOf(s) * scale +
      "%";
    track.append(bar);
    n.className = "num";
    n.textContent = secs(s.a) + " → " + secs(s.b) + " · " + secs(lengthOf(s));
    b.append("#" + (i + 1) + " " + names()[s.g], track, n);
    root.append(b);
    buttons[i] = b;
  }
}
function paint() {
  const pending = data ? hot(position) : [],
    live = counts(pending),
    total = data ? counts(data.spans) : [];
  if (watch) {
    const snapshot = watch.snapshot;
    const paired = counts(snapshot?.replay?.spans || []);
    for (const i of indexes) {
      live[i] = snapshot?.waiting[i] || 0;
      total[i] = live[i] + paired[i];
    }
  }
  desksUI.forEach((desk, i) => {
    desk.disabled = !!watch || !total[i];
    desk.setAttribute("aria-pressed", filter === i);
    desk.classList.toggle("live", live[i] > 0);
    const label =
      names()[i] + (data || watch ? " " + live[i] + "/" + total[i] : "");
    if (desk.lastChild.textContent !== label) {
      desk.lastChild.textContent = names()[i];
      if (data || watch) {
        const counter = document.createElement("b");
        counter.textContent = " " + live[i] + "/" + total[i];
        desk.lastChild.append(counter);
      }
      deskSprite(desk.firstChild, faces[i], live[i] > 0);
    }
  });
  if (!data) return;
  const clock = el("clock");
  if (clock.valueAsNumber !== position) clock.value = position;
  const value = t(
    `第 ${position} 毫秒，共 ${data.elapsed} 毫秒，${pending.length} 个请求等待结果`,
    `${position} of ${data.elapsed} milliseconds, ${pending.length} pending`,
  );
  if (clock.getAttribute("aria-valuetext") !== value)
    clock.setAttribute("aria-valuetext", value);
  set("position", secs(position) + " / " + secs(data.elapsed));
  el("back").disabled = position === 0;
  el("next").disabled = position === data.elapsed;
  set("play", frame === null ? t("▶ 播放", "▶ Play") : t("Ⅱ 暂停", "Ⅱ Pause"));
  const s = data.spans[chosen];
  set(
    "focus",
    (s
      ? "#" +
        (chosen + 1) +
        " " +
        names()[s.g] +
        " · " +
        secs(lengthOf(s)) +
        " · "
      : "") +
      pending.length +
      t(" 个请求等待结果", " pending"),
  );
}
function pause() {
  cancelAnimationFrame(frame);
  frame = null;
}
function jump(ms, i = -1, retain = false) {
  pause();
  if (!retain && filter !== -1) {
    filter = -1;
    list();
  }
  buttons[chosen]?.setAttribute("aria-pressed", "false");
  chosen = i;
  buttons[chosen]?.setAttribute("aria-pressed", "true");
  if (!retain && buttons[i])
    el("list").scrollTop =
      buttons[i].offsetTop - buttons[i].parentNode.firstChild.offsetTop;
  position = ms;
  paint();
  announcePosition();
}
// An output element creates an implicit live region. Keep animation frames
// silent and announce discrete stops only. The focused slider reads its own value.
function announcePosition() {
  const clock = el("clock");
  set(
    "cue",
    document.activeElement === clock
      ? ""
      : clock.getAttribute("aria-valuetext"),
  );
}
function chooseGroup(i) {
  filter = i;
  list();
  const selected = data.spans.findIndex((s) => s.g === i);
  jump(selected < 0 ? position : data.spans[selected].a, selected, true);
}
el("all").onclick = () => chooseGroup(-1);
el("sort").onchange = list;
el("clock").oninput = () => jump(+el("clock").value, -1, true);
function step(dir) {
  const stops = [...new Set(data.spans.flatMap((s) => [s.a, s.b]))].sort(
    (a, b) => dir * (a - b),
  );
  jump(stops.find((ms) => (ms - position) * dir > 0) ?? position, -1, true);
}
el("back").onclick = () => step(-1);
el("next").onclick = () => step(1);
el("play").onclick = () => {
  if (frame !== null) {
    pause();
    paint();
    announcePosition();
    return;
  }
  set("cue", "");
  buttons[chosen]?.setAttribute("aria-pressed", "false");
  chosen = -1;
  if (position === data.elapsed) position = 0;
  const start = performance.now(),
    from = position;
  function tick(now) {
    position = Math.min(
      data.elapsed,
      from + Math.floor((Math.max(0, now - start) * data.elapsed) / 15000),
    );
    frame = position < data.elapsed ? requestAnimationFrame(tick) : null;
    paint();
    if (frame === null) announcePosition();
  }
  tick(start);
};
function clearCard() {
  revision++;
  set("copied", "");
  el("md").value = "";
  el("card").removeAttribute("src");
  if (previewURL) URL.revokeObjectURL(previewURL);
  previewURL = "";
}
// Draw a step function. Several requests at one desk can be pending together.
// Keep the entire time axis, including gaps, even for an all-zero recording.
function activityGraph({ spans, elapsed, peak, at }) {
  const changes = new Map();
  for (const { a, b } of spans) {
    changes.set(a, (changes.get(a) || 0) + 1);
    changes.set(b, (changes.get(b) || 0) - 1);
  }
  const x = (ms) => +(48 + (928 * ms) / (elapsed || 1)).toFixed(3);
  let n = 0,
    path = "M48 595";
  for (const [ms, delta] of [...changes].sort((a, b) => a[0] - b[0])) {
    if (!delta) continue;
    n += delta;
    path += "H" + x(ms) + "V" + (595 - (110 * n) / (peak || 1)).toFixed(3);
  }
  path += "H976";
  return `<rect x="18" y="448" width="988" height="209" rx="16" fill="#171629"/>
 <path d="M48 485H976M48 540H976M48 595H976" stroke="#47425f" stroke-width="2" stroke-dasharray="6 6"/>
 <path d="${path}Z" fill="#32595b"/>
 <path d="${path}" fill="none" stroke="#80ebc5" stroke-width="4" stroke-linejoin="round"/>
 <path d="M${x(at)} 474V601" stroke="#ffcf83" stroke-width="3" stroke-dasharray="7 4"/>
 <circle cx="${x(at)}" cy="${peak ? 485 : 595}" r="7" fill="#ffcf83"/>
 <g font-size="22"><text x="48" y="634">0s</text>
 <text x="512" y="634" text-anchor="middle" fill="#ffcf83">${t("首次峰值", "First peak")} · ${secs(at)}</text>
 <text x="976" y="634" text-anchor="end">${secs(elapsed)}</text></g>
 <text x="512" y="699" font-size="23" text-anchor="middle" fill="#bbb5d7">${t("含等待数曲线 · 用工具回放打开原图", "Pending requests · Open the original SVG in Tool Replay")}</text>`;
}
function preview(source, alt) {
  previewURL = URL.createObjectURL(
    new Blob([source], { type: "image/svg+xml" }),
  );
  el("card").src = previewURL;
  el("card").alt = alt;
}
function card() {
  if (!data) return;
  clearCard();
  const portable = el("portable").checked;
  const motion = el("motion").checked;
  shareInfo(portable || motion);
  const art = deskArt(faces);
  if (motion) {
    const image = motionCard(data, art, en);
    preview(image.svg, image.alt);
    el("md").value = image.md;
    return;
  }
  const { spans, peak, at: when, elapsed, overlap } = data;
  const peaks = counts(hot(when)),
    total = counts(spans);
  const title =
    t("工具请求峰值", "Peak pending tools") + " · " + peak + " · " + secs(when);
  const desc =
    spans.length +
    t(" 次工具调用", " tool " + (spans.length === 1 ? "call" : "calls")) +
    " · " +
    t("区间 ", "Window ") +
    secs(elapsed) +
    " · " +
    t("重叠 ", "Overlap ") +
    secs(overlap) +
    (data.skipped ? " · " + t("已排除 ", "Excluded ") + data.skipped : "");
  const groups = indexes
    .map((i) => {
      const scale = 168 / (elapsed || 1);
      const bars = spans
        .filter((s) => s.g === i)
        .map(
          (s) =>
            '<rect y="349" x="' +
            Math.min(167, scale * s.a).toFixed(3) +
            '" width="' +
            Math.max(1, scale * lengthOf(s)).toFixed(3) +
            '" height="10"/>',
        )
        .join("");
      return (
        '<g transform="translate(' +
        (18 + 205 * i) +
        ' 0)"><g transform="translate(1 100) scale(2.6)" shape-rendering="crispEdges">' +
        art.desks[i][0] +
        (peaks[i] ? art.desks[i][1] : "") +
        '</g><text x="84" y="315" text-anchor="middle" font-size="24" fill="' +
        inks[i] +
        '">' +
        names()[i] +
        " " +
        peaks[i] +
        "/" +
        total[i] +
        '</text><rect width="168" y="349" height="10" rx="4" fill="#484363"/><g fill="' +
        inks[i] +
        '">' +
        bars +
        "</g></g>"
      );
    })
    .join("");
  const height = portable ? 726 : 464;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="${height}" viewBox="0 0 1024 ${height}" role="img">` +
    (portable ? encodeReplay(data) : "") +
    "<title>" +
    title +
    " · " +
    desc +
    `</title><rect width="1024" height="${height}" fill="#231f36"/><g transform="translate(0 2) scale(4 3.05)" shape-rendering="crispEdges">` +
    art.window +
    '</g><g fill="#fff" font-weight="700" font-family="system-ui,sans-serif"><rect x="8" y="8" width="1008" height="70" rx="14" fill="#201c36" opacity=".88"/><text x="30" y="54" font-size="30">' +
    title +
    '</text><text x="994" y="54" font-size="30" text-anchor="end" fill="#80ebc5">Pixel Crew</text>' +
    groups +
    '<text x="512" y="420" font-size="' +
    Math.min(25, Math.floor(1450 / desc.length)) +
    '" text-anchor="middle">' +
    desc +
    "</text>" +
    (portable ? activityGraph(data) : "") +
    "</g></svg>";
  preview(svg, title + " · " + desc);
  if (portable) {
    el("md").value =
      "![" +
      el("card").alt +
      "](pixel-crew-tool-replay.svg)\n\n" +
      t(
        "下载[原图](pixel-crew-tool-replay.svg)，用 [Pixel Crew 工具回放](https://github.com/BingGuanqi/pixel-crew/releases/tag/tools-v1.3.1) 打开 SVG。工位显示峰值时等待数 / 总数，时间包含排队与记录延迟。",
        "Save the [original SVG](pixel-crew-tool-replay.svg) and open it in [Pixel Crew Tool Replay](https://github.com/BingGuanqi/pixel-crew/releases/tag/tools-v1.3.1). Desks show pending at peak / total. Times include waiting and logging delays.",
      ) +
      "\n";
    return;
  }
  el("md").value =
    "![" +
    el("card").alt +
    "](pixel-crew-tools.svg)\n\n[Pixel Crew](https://github.com/BingGuanqi/pixel-crew) · " +
    t(
      "工位数字为峰值时等待数 / 总请求数。含等待和记录延迟。",
      "Pending at peak / total per desk. Includes waiting and logging delays.",
    ) +
    "\n";
}
el("mode").onchange = card;
el("share").ontoggle = () => {
  if (el("share").open && data) card();
};
el("download").onclick = () => {
  if (!previewURL) return;
  const link = document.createElement("a");
  link.download = el("motion").checked
    ? motionFile
    : el("portable").checked
      ? "pixel-crew-tool-replay.svg"
      : "pixel-crew-tools.svg";
  link.href = previewURL;
  link.click();
};
el("snippet").onclick = async () => {
  const id = revision;
  try {
    await navigator.clipboard.writeText(el("md").value);
    if (id === revision) set("copied", t("已复制", "Copied"));
  } catch {
    if (id === revision) {
      el("md").select();
      set("copied", t("已选中，请手动复制", "Selected. Copy manually."));
    }
  }
};
function replace(next) {
  links?.reset(next);
  pause();
  data = next;
  position = data?.at || 0;
  chosen = filter = -1;
  issue = "";
  buttons = [];
  el("list").replaceChildren();
  el("share").open = false;
  el("still").checked = true;
  el("inspect").open = false;
  set("rows", "");
  clearCard();
  el("sort").value = "time";
  el("guide").open = false;
  for (const id of ["table", "partial", "focus", "position"]) set(id, "");
  for (const id of ["peak", "parallel", "longest"]) {
    el(id).onclick = null;
    el(id).lastElementChild.textContent = "";
  }
  el("clock").removeAttribute("aria-valuetext");
  set("cue", "");
  el("clock").value = 0;
  el("clock").max = data?.elapsed ?? 0;
  render();
}
let watch = null;
function stopRead() {
  if (watch) {
    clearTimeout(watch.timer);
    watch.abort.abort();
    watch = null;
  }
  loading?.abort();
  loading = null;
}
async function read(files) {
  stopRead();
  if (files.length !== 1) {
    issue = "mixed";
    render();
    return;
  }
  pause();
  issue = "reading";
  const token = (loading = new AbortController());
  render();
  const file = files[0];
  let next;
  try {
    if (file.size > maxBytes) next = { error: "size" };
    else {
      const buffer = await file.arrayBuffer();
      if (token.signal.aborted) return;
      const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
      next =
        text.trimStart().startsWith("<") || /\.svg$/i.test(file.name)
          ? parseReplay(text.trim())
          : await parseLog(text, token.signal);
    }
  } catch {
    next = { error: "invalid" };
  }
  if (token.signal.aborted) return;
  loading = null;
  if (next.error) {
    issue = next.error;
    render();
  } else {
    replace(next);
    return next;
  }
}
el("lang").onclick = () => {
  en = !en;
  set("cue", "");
  render();
};
el("reset").onclick = () => {
  stopRead();
  replace(null);
};
el("open").onclick = () => {
  if (watch) finish();
  el("pick").click();
};
el("pick").onchange = () => {
  const files = [...el("pick").files];
  el("pick").value = "";
  if (files.length) read(files);
};
document.ondragover = (e) => {
  e.preventDefault();
  el("intro").classList.add("over");
};
document.ondragleave = () => el("intro").classList.remove("over");
document.ondrop = (e) => {
  e.preventDefault();
  el("intro").classList.remove("over");
  read(e.dataTransfer.files);
};

const canFollow = typeof window.showOpenFilePicker === "function";
function followView() {
  el("monitor").hidden = !watch;
  el("followBox").hidden = !canFollow || !!watch || !!data || !!loading;
  set("follow", t("跟随 JSONL", "Follow JSONL"));
  set(
    "followHint",
    t(
      "点此选择或拖入此框。仅在本页可见时，每 2 秒检查一次这个文件，直到你停止或关闭页面。",
      "Choose a file or drop it here. Checks this file every 2 seconds while visible until you stop or close the page.",
    ),
  );
  el("recent").replaceChildren();
  if (!watch) {
    for (const id of [
      "waiting",
      "paired",
      "excluded",
      "watchNote",
      "following",
    ])
      set(id, "");
    return;
  }
  el("reset").hidden = false;
  el("example").hidden = el("guide").hidden = true;
  const s = watch.snapshot;
  const paired = s?.replay?.spans.length || 0;
  const waiting = s?.waiting.reduce((a, b) => a + b, 0) || 0;
  set(
    "title",
    ["JSONL", "Codex CLI", "Claude Code"][s?.source || 0] +
      t(" · 工具动态", " · Tool activity"),
  );
  set(
    "hint",
    t(
      "工位显示未见结果数 / 记录数。日志可能延迟或中断，亮灯不代表工具仍在运行。",
      "Desks show unanswered / tracked requests. Logs can lag or stop. A lit desk does not prove a tool is still running.",
    ),
  );
  set(
    "following",
    !s
      ? t("正在读取…", "Reading…")
      : document.hidden
        ? t("切回页面后继续", "Paused while hidden")
        : t("正在跟随 · 本机文件", "Following · local file"),
  );
  if (paired) {
    const recent = [...s.replay.spans].sort((a, b) => b.b - a.b).slice(0, 3);
    set("recent", t("最近配对", "Latest pairs"));
    for (const item of recent) {
      const chip = document.createElement("span");
      chip.style.color = inks[item.g];
      chip.textContent = names()[item.g] + " · " + secs(lengthOf(item));
      el("recent").append(chip);
    }
  }
  set("waitingLabel", t("未见结果", "Unanswered"));
  set("pairedLabel", t("已配对", "Paired"));
  set("excludedLabel", t("已排除", "Excluded"));
  set("waiting", s ? waiting : "—");
  set("paired", s ? paired : "—");
  set("excluded", s ? s.skipped : "—");
  set(
    "watchNote",
    s?.partial
      ? t(
          "末行尚未解析，等下一次写入。",
          "Last line unreadable. Waiting for the next write.",
        )
      : !s || !s.source
        ? t("等待支持的工具记录。", "Waiting for supported tool records.")
        : t(
            "停止后仅回放已配对且计时有效的调用。含失败结果。",
            "Stop to replay timed pairs, including failed results.",
          ),
  );
  set(
    "finish",
    paired ? t("停止并回放", "Stop & replay") : t("停止跟随", "Stop following"),
  );
}
function finish(error = "") {
  const replay = watch?.snapshot?.replay;
  stopRead();
  replace(error ? null : replay || null);
  if (error) {
    issue = error;
    message();
  }
}
// Each update is an independent snapshot. Never join two versions or let
// an old read replace a different file. No handles survive a stop.
async function poll(w) {
  if (watch !== w || w.busy || document.hidden) return;
  clearTimeout(w.timer);
  w.busy = true;
  try {
    const file = await w.handle.getFile();
    if (watch !== w) return;
    if (file.size > maxBytes) return finish("size");
    if (file.size < w.size) return finish("shorter");
    if (file.size !== w.size || file.lastModified !== w.modified) {
      const bytes = await file.arrayBuffer();
      if (watch !== w) return;
      // A writer may be in the middle of a multibyte character.
      const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes, {
        stream: true,
      });
      const s = await parseLog(raw, w.abort.signal, true);
      if (watch !== w) return;
      if (s.error) return finish(s.error);
      w.snapshot = s;
      w.size = file.size;
      w.modified = file.lastModified;
      followView();
      paint();
    }
    w.retry = false;
  } catch (err) {
    if (watch !== w) return;
    if (err.name !== "NotReadableError" || w.retry)
      return finish("unavailable");
    w.retry = true; // The file may have changed between getFile and arrayBuffer.
  } finally {
    w.busy = false;
    if (watch === w && !document.hidden)
      w.timer = setTimeout(() => poll(w), 2000);
  }
}
async function follow(picked) {
  stopRead();
  const w = (watch = { abort: new AbortController(), size: -1 });
  replace(null);
  try {
    const [handle] = await picked;
    if (watch !== w) return;
    if (handle?.kind !== "file" || !/\.jsonl$/i.test(handle.name))
      return finish("unavailable");
    w.handle = handle;
    await poll(w);
  } catch (err) {
    if (watch === w) finish(err.name === "AbortError" ? "" : "unavailable");
  }
}
document.addEventListener("visibilitychange", () => {
  if (!watch) return;
  clearTimeout(watch.timer);
  followView();
  if (!document.hidden && watch.handle) poll(watch);
});
window.addEventListener("pagehide", () => {
  if (watch) finish();
});
el("follow").onclick = () =>
  follow(
    window.showOpenFilePicker({
      multiple: false,
      types: [
        { description: "JSONL", accept: { "application/json": [".jsonl"] } },
      ],
    }),
  );
const zone = el("followBox");
zone.ondragover = (e) => {
  e.preventDefault();
  e.stopPropagation();
  el("intro").classList.remove("over");
  zone.classList.add("over");
};
zone.ondragleave = () => zone.classList.remove("over");
zone.ondrop = (e) => {
  e.preventDefault();
  e.stopPropagation();
  zone.classList.remove("over");
  el("intro").classList.remove("over");
  const items = e.dataTransfer.items;
  if (items.length !== 1 || !items[0].getAsFileSystemHandle) {
    issue = items.length !== 1 ? "mixed" : "unavailable";
    message();
    return;
  }
  follow(Promise.all([items[0].getAsFileSystemHandle()]));
};
el("finish").onclick = () => finish();

el("recording").onclick = () => {
  stopRead();
  replace(exampleData);
};
const links = typeof replayLinks === "function" ? replayLinks() : null;
if (links) links.start();
else render();
