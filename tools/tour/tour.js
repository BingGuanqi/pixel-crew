const $ = (id) => document.getElementById(id);
function set(id, value) {
  if ($(id).textContent !== value) $(id).textContent = value;
}
const hosted = document.documentElement.hasAttribute("data-hosted");
const desktop = document.documentElement.hasAttribute("data-desktop");
const phaseNames = ["assign", "parallel", "review", "decide"];
const starts = [
  trace.rows[0][0][0],
  trace.rows[2][0][0],
  trace.rows[0][1][0],
  trace.elapsed,
];
const languageHint = hosted
  ? location.hash.split("/")[0]
  : desktop
    ? location.hash
    : "";
let zh =
    languageHint === "#zh" ||
    (languageHint !== "#en" && /^zh/i.test(navigator.language)),
  decision = "",
  selected = 2,
  position = trace.rows[2][0][0],
  frame = null,
  fresh = true;
const t = (en, ch) => (zh ? ch : en);
const seconds = (ms) => (ms / 1000).toFixed(3);
const repo = "https://github.com/BingGuanqi/pixel-crew";
const people = () => [
  t("QA lead", "质量主管"),
  t("Review A", "审查员 A"),
  t("Review B", "审查员 B"),
];
const desks = [],
  bars = [],
  tracks = [];
const first = "The startup script is start.";
const final = first + "\nClick Create snapshot → Run → Approve.";
const colorsByRole = ["#91c5ff", "#d6a1ff", "#ffdb90"];
const active = ([start, end]) => start <= position && position < end;
const phaseLinks = phaseNames.map((name, i) => {
  const link = document.createElement(hosted ? "a" : "button");
  link.className = "btn";
  link.dataset.step = "0" + (i + 1);
  link.setAttribute("aria-controls", "room report");
  link.onclick = (event) => {
    if (
      hosted &&
      (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
    )
      return;
    event.preventDefault();
    if (hosted) history.replaceState(null, "", link.hash);
    jump(i);
  };
  $("phases").append(link);
  return link;
});
function jump(i) {
  stop();
  seek(starts[i]);
  if (i === 3) focusDecision();
}
function focusDecision() {
  $(decision ? "undo" : "approve").focus({ preventScroll: true });
  $("review").scrollIntoView({ block: "nearest" });
}
function pick(i) {
  stop();
  fresh = false;
  selected = i === 0 && selected === 0 ? 3 : i;
  position = selected === 3 ? trace.rows[0][1][0] : trace.rows[i][0][0];
  draw();
  if (matchMedia("(max-width: 780px)").matches) {
    $("report").focus({ preventScroll: true });
    $("report").scrollIntoView({ block: "nearest" });
  }
}
skyline($("view"));
avatar($("mark"), 8);
$("scrub").max = trace.elapsed;
trace.rows.forEach((slots, i) => {
  const desk = document.createElement("button");
  desk.className = "desk";
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  canvas.setAttribute("aria-hidden", "true");
  desk.append(canvas, document.createElement("span"));
  $("room").append(desk);
  desks.push(desk);
  const lane = document.createElement("button");
  lane.className = "lane";
  const rail = document.createElement("span");
  rail.className = "rail";
  lane.append(document.createElement("span"), rail);
  $("tracks").append(lane);
  tracks.push(lane);
  bars.push(
    slots.map(([a, b]) => {
      const part = document.createElement("i");
      rail.append(part);
      part.style.left = (a * 100) / trace.elapsed + "%";
      part.style.width = ((b - a) * 100) / trace.elapsed + "%";
      part.style.background = colorsByRole[i];
      return part;
    }),
  );
  for (const button of [lane, desk]) {
    button.setAttribute("aria-controls", "report");
    button.onclick = () => pick(i);
  }
});
let previousPaper = "";
function paper() {
  const reviewing = selected === 3 && position < trace.elapsed;
  const key = [zh, selected, decision, reviewing].join("/");
  if (key === previousPaper) return;
  previousPaper = key;
  const lane = selected === 3 ? 0 : selected;
  const [a, b] = trace.rows[lane][selected === 3 ? 1 : 0];
  avatar($("face"), lane + 4);
  set(
    "person",
    selected === 3 && !reviewing
      ? t("The delivery", "交付原文")
      : people()[lane],
  );
  set("callLabel", t("Call", "调用"));
  set("ref", ["01", "02", "03", "04"][selected] + " / 04");
  set("stage", seconds(a) + " – " + seconds(b) + " s");
  set(
    "receipt",
    reviewing
      ? t("Both reviews received", "两份回执已收齐")
      : t("Recorded reply at ", "事后回执 · ") + seconds(b) + " s",
  );
  const notes = [
    t(
      "The lead gave Review A the startup check and Review B the approval instructions. Both received the same package snapshot.",
      "主管把启动脚本交给 A，把验收步骤交给 B。两人拿到同一份项目快照。",
    ),
    t(
      "A found start and test in package.json and confirmed the script name. The tool only read the manifest.",
      "A 在 package.json 里找到了 start 和 test，确认了启动脚本名。工具只读取了清单。",
    ),
    t(
      "B checked the steps against the brief. The lead had yet to combine the two lines, so B left the length check open.",
      "B 按派单要求核对了操作顺序。当时还没有合稿，B 无法核对全文是否只有两行。",
    ),
    t(
      "Review B never saw the final wording. The lead combined the replies, checked the length and submitted these two lines.",
      "审查员 B 没看到合稿。主管收齐两份回复，核对行数后交了这两行。",
    ),
  ];
  set(
    "detail",
    reviewing
      ? t(
          "A confirmed the script name. B checked the steps but could not see the full tip. The lead still needs to check the two lines together.",
          "A 确认了脚本名，B 核对了操作步骤。B 没见到合稿，还得由主管核对合在一起是否正好两行。",
        )
      : notes[selected],
  );
  const quote = reviewing
    ? ""
    : ["", first, "The combined onboarding tip was not supplied.", final][
        selected
      ];
  $("quote").hidden = !quote;
  if (selected === 3) {
    // Keep the two logical lines identifiable even on a narrow screen.
    $("quote").replaceChildren(
      ...quote.split("\n").map((text) => {
        const line = document.createElement("span");
        line.textContent = text;
        return line;
      }),
    );
  } else {
    $("quote").textContent = quote;
  }
  set(
    "source",
    t("View the original package.json ↗", "查看当时的 package.json ↗"),
  );
  const last = selected === 3 && !reviewing;
  $("options").hidden = !last || !!decision;
  $("undo").hidden = !last || !decision;
  $("reviewLinks").hidden = !last || !decision;
  if (last) {
    set(
      "question",
      decision
        ? t("Your review", "你的判断")
        : t("Would you approve the tip?", "你会批准这份提示吗？"),
    );
    set(
      "result",
      decision === "approve"
        ? t(
            "The tip meets the brief. The snapshot confirms the script name, and the lead checked the two lines. It does not prove the app started.",
            "提示符合派单要求。快照能确认脚本名，主管也核对了行数。现有证据无法证明应用启动成功。",
          )
        : decision === "return"
          ? t(
              "For proof that it ran, ask for a launch record. The team was asked for instructions only. Three receipts came from one snapshot.",
              "若要核实启动结果，可以要求补交运行记录。原任务只要求写操作提示，三份回执都来自同一份快照。",
            )
          : "",
    );
  } else {
    set(
      "question",
      selected === 2
        ? t("Did the lead resolve the open check?", "主管解决了这个疑问吗？")
        : t("What did the lead deliver?", "主管最后交付了什么？"),
    );
    set("result", "");
  }
  $("showFinal").hidden = last;
  set(
    "note",
    t(
      "Local review only. The recording ends before a human decision.",
      "仅在本页判断。原始记录止于人工验收前。",
    ),
  );
}
function phaseStatus() {
  // A starts 3 ms before B. Use actual call boundaries for the desk lights
  // and status, even in the short gaps between calls.
  const phase =
    position === trace.elapsed
      ? 3
      : position >= starts[2]
        ? 2
        : position >= trace.rows[1][0][0]
          ? 1
          : 0;
  if (
    hosted &&
    !phaseLinks[phase].hasAttribute("aria-current") &&
    location.hash.includes("/")
  ) {
    history.replaceState(null, "", phaseLinks[phase].hash);
  }
  phaseLinks.forEach((link, i) => {
    if (i !== phase) link.removeAttribute("aria-current");
    else if (!link.hasAttribute("aria-current"))
      link.setAttribute("aria-current", "step");
  });
  const [lead, a, b] = trace.rows;
  const status =
    phase === 3
      ? decision
        ? t("Reviewed locally", "已在本页判断")
        : t("Your decision", "等你验收")
      : active(lead[0])
        ? t("Lead assigning", "主管分工中")
        : active(lead[1])
          ? t("Lead checking", "主管核对合稿")
          : active(b[0])
            ? t("A + B working", "A 和 B 并行审查")
            : active(a[0])
              ? t("A checking", "A 核对脚本")
              : t("Handoff", "交接中");
  set("record", status);
}
function draw() {
  phaseStatus();
  $("scrub").value = position;
  $("scrub").setAttribute(
    "aria-valuetext",
    seconds(position) + t(" seconds", " 秒"),
  );
  $("tracks").style.setProperty("--at", (position * 100) / trace.elapsed + "%");
  set("elapsed", seconds(position));
  set(
    "play",
    frame !== null
      ? t("Ⅱ Pause", "Ⅱ 暂停")
      : fresh || position === trace.elapsed
        ? t("▶ Play 15s", "▶ 播放 15 秒")
        : t("▶ Resume", "▶ 继续"),
  );
  const target = selected === 3 ? 0 : selected;
  trace.rows.forEach((slots, i) => {
    const live = slots.some(active);
    const desk = desks[i];
    if (desk.dataset.on !== String(live)) {
      desk.dataset.on = live;
      desk.classList.toggle("on", live);
      deskSprite(desk.firstChild, i + 4, live);
    }
    for (const button of [desk, tracks[i]]) {
      button.setAttribute("aria-pressed", i === target);
      button.setAttribute(
        "aria-label",
        people()[i] +
          (live ? t(", active", "，调用中") : t(", idle", "，空闲")) +
          (i === 0 && selected === 0
            ? t(", inspect the final check", "，查看合稿")
            : t(", inspect the assignment", "，查看分工")),
      );
    }
    slots.forEach((s, n) => bars[i][n].classList.toggle("active", active(s)));
  });
  paper();
}
function stop() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
}
function seek(ms, fromB = false) {
  fresh = false;
  position = Math.min(trace.elapsed, Math.max(0, Math.round(ms)));
  // Show a single receipt alongside the shared clock. Both overlapping calls
  // remain lit. Pick either desk to see its exact window and recorded reply.
  const midpoint = (trace.rows[2][0][0] + trace.rows[2][0][1]) / 2;
  if (position >= trace.rows[0][1][0]) selected = 3;
  else if (position < trace.rows[1][0][0]) selected = 0;
  else {
    const switchAt = frame !== null && !fromB ? midpoint : trace.rows[2][0][0];
    selected = position >= switchAt && position < trace.rows[2][0][1] ? 2 : 1;
  }
  draw();
}
$("play").onclick = () => {
  if (frame !== null) {
    stop();
    draw();
    return;
  }
  const base = fresh || position === trace.elapsed ? 0 : position;
  const fromB = base > 0 && selected === 2;
  const start = performance.now();
  function tick(now) {
    const at = base + ((now - start) * trace.elapsed) / 15000;
    frame = at >= trace.elapsed ? null : requestAnimationFrame(tick);
    seek(at, fromB);
  }
  tick(start);
};
$("scrub").oninput = () => {
  stop();
  seek(+$("scrub").value);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stop();
    draw();
  }
});
$("showFinal").onclick = () => {
  if (hosted) history.replaceState(null, "", phaseLinks[3].hash);
  jump(3);
};
for (const id of ["approve", "return", "undo"]) {
  $(id).onclick = () => {
    stop();
    decision = id === "undo" ? "" : id;
    seek(trace.elapsed);
    focusDecision();
  };
}
function language() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = t(
    "Pixel Crew · One job, three agents",
    "Pixel Crew · 三个智能体，一张工单",
  );
  set("language", t("中文", "English"));
  set("launch", t("Run locally", "本地启动"));
  set("back", t("↑ Back to desks", "↑ 返回工位"));
  set("next", t("Run your first job", "派发第一张工单"));
  set("suggest", t("Give feedback on GitHub ↗", "在 GitHub 反馈 ↗"));
  if (hosted) {
    $("handoff").hidden = false;
    $("handoff").href = "handoff.html" + t("#en", "#zh");
    set(
      "handoff",
      t("Review your own package.json →", "验收自己的 package.json →"),
    );
    set("next", t("Start a local office", "启动本地办公室"));
    $("jump").hidden = false;
    avatar($("mini"), 1);
    $("sessions").href = "sessions.html" + t("#en", "#zh");
    set("sessionLabel", t("My sessions →", "看我的会话 →"));
    $("ci").href = "actions.html" + t("#en", "#zh");
    set("ci", t("Public CI →", "公开 CI →"));
  }
  set("headline", t("Three AI agents.", "三名 AI 员工。"));
  set("subject", t("Your call.", "你来验收。"));
  set(
    "brief",
    t(
      "Your local AI team owes you two lines for a new hire. Name the startup script and explain how to approve a snapshot.",
      "你给本地 AI 团队派了一张工单。给新人写两行提示，写明启动脚本名和快照验收步骤。",
    ),
  );
  $("phases").setAttribute(
    "aria-label",
    t("Jump to a stage of the recorded job", "跳转到工单实录阶段"),
  );
  const labels = t(
    ["Assign", "Parallel", "Check", "Decide"],
    ["主管派单", "并行审查", "主管复核", "我来验收"],
  );
  phaseLinks.forEach((link, i) => {
    link.textContent = labels[i];
    if (hosted) link.href = t("#en/", "#zh/") + phaseNames[i];
  });
  set("provider", t("Codex CLI · 4 calls", "Codex CLI · 4 次调用"));
  $("scrub").setAttribute("aria-label", t("Job time", "工单时间"));
  people().forEach((name, i) => {
    desks[i].lastChild.textContent = name;
    tracks[i].firstChild.textContent = name;
  });
  set(
    "caption",
    t(
      "Recorded job · A and B overlapped for ",
      "工单实录 · A 和 B 并行工作了 ",
    ) +
      seconds(trace.overlap) +
      t(
        " s. Lit screens show active calls. Select a desk to read its reply.",
        " 秒。亮屏表示调用中，点工位查看事后回执。",
      ),
  );
  set("approve", t("Approve tip", "批准提示"));
  set("return", t("Ask for proof", "要求补证"));
  set("undo", t("Review again", "重新判断"));
  set("showFinal", t("Read delivery →", "查看交付 →"));
  set("evidence", t("Recording and receipts ↗", "原始记录与回执 ↗"));
  $("evidence").href =
    repo +
    (zh ? "/blob/main/README.zh-CN.md#实录复盘" : "#inside-the-recording");
  set("project", t("Project on GitHub ↗", "GitHub 仓库 ↗"));
  if (hosted) {
    $("other").href = "tools.html" + t("#en", "#zh");
    set("other", t("Replay tool calls →", "回放工具调用 →"));
  } else set("other", t("Download replay player ↓", "下载回放器 ↓"));
  set("install", t("Start your own office", "启动你的办公室"));
  set(
    "requirements",
    t(
      "Run this in a terminal with Node.js 24+ or 22.x from 22.13.0. On Windows use npx.cmd. The first snapshot needs no model or API key.",
      "使用 Node.js 24 及以上版本，或 22.13.0 起的 22.x 版本，在终端运行。Windows 请用 npx.cmd。第一张快照工单不需要模型或密钥。",
    ),
  );
  if (desktop) {
    $("command").value = "node office/cli.mjs --open";
    set(
      "requirements",
      t(
        "In the extracted Pixel Crew folder, run this command with Node.js 24+ or 22.x from 22.13.0. The first snapshot works offline.",
        "请在解压后的 Pixel Crew 文件夹中运行下面的命令，需要 Node.js 24 及以上或 22.13.0 起的 22.x。第一张快照可离线生成。",
      ),
    );
    $("download").href = "../START-HERE.html" + t("#en", "#zh");
    set("download", t("Setup guide", "启动指南"));
    $("other").href = "replay.html" + t("#en", "#zh");
    set("other", t("Open delivery replay", "打开交付回放"));
  } else set("download", t("Desktop ZIP ↓", "桌面包 ZIP ↓"));
  set("copy", t("Copy command", "复制命令"));
  set("feedback", "");
  set(
    "task",
    t(
      "Choose Create snapshot → Run. Check the listed scripts, then choose Actions ↓ → Approve. No scripts run.",
      "点「生成快照 → 生成工作单」。核对脚本名，点「跳到验收 ↓ → 批准完成」。不会执行这些脚本。",
    ),
  );
  $("command").setAttribute("aria-label", t("Launch command", "启动命令"));
  $("close").setAttribute("aria-label", t("Close", "关闭"));
  draw();
}
$("language").onclick = () => {
  zh = !zh;
  language();
  draw();
  if (hosted) {
    const current = phaseLinks.find((link) =>
      link.hasAttribute("aria-current"),
    );
    history.replaceState(
      null,
      "",
      location.hash.includes("/") ? current.hash : t("#en", "#zh"),
    );
  }
};
$("back").onclick = (event) => {
  event.preventDefault();
  desks[selected === 3 ? 0 : selected].focus({ preventScroll: true });
  $("desks").scrollIntoView({ block: "start" });
};
$("next").onclick = $("launch").onclick = () => {
  stop();
  draw();
  set("feedback", "");
  $("setup").showModal();
};
$("close").onclick = () => $("setup").close();
$("copy").onclick = async () => {
  const field = $("command");
  try {
    await navigator.clipboard.writeText(field.value);
    set(
      "feedback",
      t("Copied. Paste into your terminal.", "已复制，可粘贴到终端。"),
    );
  } catch {
    field.focus();
    field.select();
    set(
      "feedback",
      t("Command selected. Copy it manually.", "已选中启动命令，请手动复制。"),
    );
  }
};
function openRecording() {
  const match = hosted && /^#(en|zh)(?:\/([a-z]+))?$/.exec(location.hash);
  if (match) zh = match[1] === "zh";
  language();
  if (!match) return draw();
  const stage = phaseNames.indexOf(match[2]);
  if (stage >= 0) jump(stage);
  else {
    stop();
    selected = 2;
    position = starts[1];
    fresh = true;
    draw();
  }
}
if (hosted) window.addEventListener("hashchange", openRecording);
openRecording();
