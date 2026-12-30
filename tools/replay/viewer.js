const byId = (id) => document.getElementById(id);
const player = document.querySelector(".callReplay");
const screenPanel = document.querySelector(".screen");
let english = !(
  location.hash === "#zh" ||
  (location.hash !== "#en" && /^zh/i.test(navigator.language))
);
let current = recording,
  stop,
  revision = 0,
  message = "";
const tr = (zh, en) => (english ? en : zh);
const format = (ms) => (ms / 1000).toFixed(3) + " s";
const set = (id, text) => {
  const el = byId(id);
  if (el.textContent !== text) el.textContent = text;
};
let room;
function jump(at, focus = true) {
  screenPanel.open = true;
  const slider = player.querySelector("input");
  slider.value = at;
  slider.dispatchEvent(new Event("input"));
  if (focus) {
    slider.focus({ preventScroll: true });
    screenPanel.scrollIntoView({ block: "start" });
  }
}
function status(key, index = 0) {
  badFile = index;
  message = key;
  byId("feedback").className = key && key !== "ok" ? "error" : "";
  const explanation =
    {
      many: tr(
        "每次最多选择 24 份文件。本次未导入。",
        "Choose up to 24 files. Nothing imported.",
      ),
      ok: tr("已载入，回放已更新。", "Loaded. Replay updated."),
      size: tr(
        "文件过大，每份最大 64 KiB。",
        "Each report must be at most 64 KiB.",
      ),
      invalid: tr(
        "请使用完整的匿名 Markdown 源码，最多 256 次调用。当前回放已保留。",
        "Use one complete anonymous Markdown export with up to 256 calls. Current replay kept.",
      ),
      failed: tr(
        "无法读取文件，请重新选择或粘贴源码。",
        "Can't read the file. Try again or paste the source.",
      ),
    }[key] || "";
  const text =
    (index
      ? tr(
          "第 " + index + " 份文件 · 本次未导入。",
          "File " + index + " · Nothing imported. ",
        )
      : "") + explanation;
  set("feedback", text);
  set("loadError", index || key === "many" ? text : "");
}
function render(position = 0, selection) {
  stop?.();
  player.replaceChildren();
  const original = current === recording;
  document.documentElement.lang = english ? "en" : "zh-CN";
  set("lang", tr("English", "中文"));
  set("brand", tr("离线回放", "Offline replay"));
  document.title = "Pixel Crew · " + byId("brand").textContent;
  const { elapsed, count, rows } = current;
  const agents = rows.length;
  set(
    "title",
    tr(
      agents + " 人 · " + count + " 次模型调用",
      agents +
        (agents === 1 ? " agent" : " agents") +
        " · " +
        count +
        (count === 1 ? " model call" : " model calls"),
    ),
  );
  set(
    "source",
    original
      ? tr("首页实录 · 质量保障部", "README · Recorded QA job")
      : tr("导入的匿名回执", "Imported report"),
  );
  set(
    "elapsed",
    tr(
      (elapsed / 1000).toFixed(3) + " 秒交付",
      format(elapsed) + " to delivery",
    ),
  );
  set(
    "context",
    original
      ? tr(
          "组长把新手指南拆成两项。两位审查员各自核对启动脚本和验收步骤，再由组长汇总。",
          "The lead split an onboarding tip into two checks. Reviewers checked the script name and approval steps before the lead wrote the tip.",
        )
      : tr(
          "仅显示相对时间和调用次数，字母与导入的报告一致。",
          "Letters match the report. Times are relative to job start.",
        ),
  );
  byId("answer").hidden = !original;
  set(
    "answerTitle",
    tr("组长交付 · 新手提示", "Lead’s delivery · Onboarding tip"),
  );
  set(
    "result",
    tr(
      "启动脚本是 start。点击「生成快照 → 生成工作单 → 批准完成」。",
      "The startup script is start. Click Create snapshot → Run → Approve.",
    ),
  );
  set(
    "scope",
    tr(
      "项目快照确认了脚本名。操作步骤来自派单要求，没有实际执行脚本。",
      "The snapshot confirmed the script name. The request supplied the steps. No script was run.",
    ),
  );
  const people = original
    ? [
        tr("质量主管", "QA lead"),
        tr("代码审查 A", "Review A"),
        tr("代码审查 B", "Review B"),
      ].map((name, i) => ({ name, avatar: portrait(i, true) }))
    : [];
  set("deskHint", tr("点工位切换调用", "Select a desk"));
  room = desks(current, people, original, selection);
  stop = mountReplay(player, current, people, english, position, room.paint);
  const parts = occupancy(current);
  byId("parts").replaceChildren();
  byId("bar").replaceChildren();
  for (const index of [2, 1, 0]) {
    const { total, first } = parts[index];
    const strip = document.createElement("span");
    strip.style.width = (100 * total) / elapsed + "%";
    byId("bar").append(strip);
    const part = document.createElement("button");
    part.className = "part";
    const name = document.createElement("span");
    name.textContent = [
      tr("无模型调用", "No calls"),
      tr("单人调用", "One active"),
      tr("多人并行", "Two or more active"),
    ][index];
    name.prepend(document.createElement("i"));
    const duration = document.createElement("b");
    duration.textContent = format(total) + (total ? " ↗" : "");
    part.append(name, duration);
    part.disabled = first === null;
    if (first !== null) part.onclick = () => jump(first);
    byId("parts").append(part);
  }
  set(
    "hint",
    tr(
      "每段时间只计一次。点一行跳到首次出现的位置。",
      "Each instant counts once. Select a row to jump to its first occurrence.",
    ),
  );
  const links = pairs(current);
  byId("together").hidden = links.length === 0;
  byId("pairs").replaceChildren();
  set("pairTitle", tr("谁在同时调用模型？", "Who overlapped?"));
  const display = (i) => people[i]?.name || String.fromCharCode(65 + i);
  for (const { left, right, total, first } of links) {
    const button = document.createElement("button");
    button.className = "part pair";
    const labels = document.createElement("span");
    for (const i of [left, right]) {
      const face = document.createElement("canvas");
      face.setAttribute("aria-hidden", "true");
      avatar(face, portrait(i, original));
      labels.append(face);
    }
    labels.append(display(left) + " + " + display(right));
    const value = document.createElement("b");
    value.textContent = format(total) + " ↗";
    button.append(labels, value);
    button.onclick = () => {
      room.select(left, first);
      jump(first);
    };
    byId("pairs").append(button);
  }
  set(
    "pairHint",
    links.length > 1
      ? tr(
          "点一组跳到首次重叠。三人以上同时调用时，多组会共用同一段时间，请勿相加。",
          "Select a pair to see its first overlap. Three or more agents can share the same time, so pair totals can overlap.",
        )
      : tr(
          "点击跳到两人首次同时调用的时刻。",
          "Select the pair to jump to their first overlap.",
        ),
  );
  set(
    "kitTitle",
    tr("制作 GitHub README 工位动画", "Make a GitHub README animation"),
  );
  set(
    "freezeLabel",
    tr("预览并发峰值静态图", "Preview still at peak activity"),
  );
  set(
    "downloadKit",
    tr(
      "下载两张 SVG 和嵌入代码 · ZIP",
      "Download both SVGs and Markdown · ZIP",
    ),
  );
  set(
    "how",
    tr(
      "字母代表员工，× 后是调用次数。解压后把两个 SVG 放在 README 旁，复制 embed.md 里的内容。仅下载到本机，不会发布。",
      "Letters identify agents. The number after × counts calls. Unzip both SVGs beside your README and paste the contents of embed.md. Nothing is posted.",
    ),
  );
  set(
    "snippet",
    tr(
      "嵌入代码 · 含项目链接，可删去",
      "Markdown · Remove the project link if you like",
    ),
  );
  byId("showKit").setAttribute(
    "aria-label",
    tr("制作 README 动画", "Make a README animation"),
  );
  showKit();
  set("share", tr("导出这张回执", "Export this replay"));
  set(
    "notice",
    tr(
      "HTML 包含离线回放器和当前工单的相对时间数据。分享前请核对文件。",
      "The HTML includes the offline player and only this job’s timing data. Check before sharing.",
    ),
  );
  set("label", tr("回放自己的工单", "Replay your own job"));
  set(
    "instructions",
    tr(
      "在工单的「协作时间图」展开「预览匿名 Markdown」，下载文件或复制完整源码。",
      "Open the job’s call timeline, expand Preview anonymous Markdown, then download or copy the full source.",
    ),
  );
  byId("paste").placeholder = tr(
    "在此粘贴 Markdown 源码",
    "Paste Markdown source",
  );
  set("load", tr("载入粘贴内容", "Load pasted text"));
  set("pick", tr("选择 .md 文件", "Open .md file"));
  set("reset", tr("恢复首页实录", "Restore README recording"));
  byId("reset").hidden = original || batch.length > 1;
  set(
    "footer",
    tr(
      "文件在本页处理。回放不会调用模型或执行工具。",
      "Files stay on this page. Playback runs no models or tools.",
    ),
  );
  drawSet();
  status(message, badFile);
}
byId("lang").onclick = () => {
  english = !english;
  render(player.querySelector("input").valueAsNumber, room.selection());
};
function replaceTrace(trace) {
  revision++;
  current = trace;
  byId("paste").value = "";
  badFile = 0;
  message = trace === recording ? "" : "ok";
  screenPanel.open = true;
  render();
  player.querySelector(".replayPlay").focus();
}
function loadReport(raw) {
  if (raw.length > maxBytes || new Blob([raw]).size > maxBytes)
    return status("size");
  const trace = readReport(raw);
  if (!trace) return status("invalid");
  selectSet([trace]);
}
byId("reset").onclick = byId("clearSet").onclick = () => selectSet([recording]);
byId("compare").onclick = () => {
  selectSet([recording, comparisonJob], 1);
  jump(occupancy(comparisonJob)[2].first, false);
};
byId("pin").onclick = () => {
  baseline = selected;
  drawSet();
  byId("jobs").children[selected].focus({ preventScroll: true });
};
byId("saveAll").onclick = () => savePlayer(true);
byId("html").onclick = () => savePlayer(false);
byId("load").onclick = () => {
  revision++;
  loadReport(byId("paste").value);
};
byId("paste").oninput = () => {
  revision++;
  status("");
};
byId("pickSet").onclick = byId("pick").onclick = () => byId("file").click();
byId("file").onchange = loadFiles;
function save(ext, url, prefix = "pixel-crew-replay") {
  const link = document.createElement("a");
  link.download = prefix + "." + ext;
  link.href = url;
  link.click();
}
byId("md").onclick = () =>
  save(
    "md",
    "data:text/markdown;charset=utf-8," +
      encodeURIComponent(timingMarkdown(current, english)),
  );
byId("svg").onclick = () =>
  save(
    "svg",
    "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(timingSVG(current, english)),
  );
byId("png").onclick = () => {
  const canvas = document.createElement("canvas");
  // A detached canvas does not inherit the document’s CJK font selection.
  canvas.lang = document.documentElement.lang;
  drawTiming(canvas, current, english);
  // Start the download within the click, as in the office.
  save("png", canvas.toDataURL("image/png"));
};
const kit = byId("kit");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let files;
function preview() {
  const image = byId("cover");
  image.alt = files.alt;
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(byId("freeze").checked ? files.still : files.animation);
}
function showKit() {
  files = null;
  byId("cover").removeAttribute("src");
  byId("embed").value = "";
  if (!kit.open) return;
  files = deskFiles(
    current,
    english,
    current.rows.map((_, i) => portrait(i, current === recording)),
  );
  set("caption", files.caption);
  byId("embed").value = files.markdown;
  preview();
}
byId("freeze").checked = motion.matches;
motion.onchange = () => {
  byId("freeze").checked = motion.matches;
  if (files) preview();
};
byId("freeze").onchange = preview;
kit.ontoggle = showKit;
byId("showKit").onclick = () => {
  kit.open = true;
  byId("kitTitle").focus({ preventScroll: true });
  kit.scrollIntoView({ block: "start" });
};
byId("downloadKit").onclick = () => {
  if (!files) return;
  const url = URL.createObjectURL(deskZip(files));
  const link = document.createElement("a");
  link.download = "pixel-crew-desks.zip";
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
byId("embed").onfocus = () => byId("embed").select();

skyline(byId("skyline"));
avatar(byId("mark"), 5);
