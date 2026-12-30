const el = (id) => document.getElementById(id);
const text = (id, value) => {
  el(id).textContent = value;
};
const desktop = document.documentElement.hasAttribute("data-desktop");
const sample = "BingGuanqi/pixel-crew#1";
const route = /^#(en|zh)(?:\/([^/]+)\/([^/]+)\/(\d+))?$/.exec(location.hash);
let english = route ? route[1] === "en" : !/^zh/i.test(navigator.language);
const t = (en, zh) => (english ? en : zh);
const lang = () => t("en", "zh");
let current = null,
  parts = [],
  pending,
  error = "";
avatar(el("brand"), 8);
skyline(el("sky"));
document.querySelectorAll("#scene canvas:not(#sky)").forEach((canvas, i) => {
  canvas.width = canvas.height = 64;
  deskSprite(canvas, i + 4, false);
});

function stageLink(issue) {
  const [path, id] = issue.label.split("#");
  // Shared links must never contain an extracted ZIP's local path.
  const page = desktop
    ? "https://bingguanqi.github.io/pixel-crew/issue.html"
    : location.origin + location.pathname;
  return page + "#" + lang() + "/" + path + "/" + id;
}
// A fragment only prefills the public locator. Never fetch on navigation.
const preset =
  route?.[2] && issueTarget(route[2] + "/" + route[3] + "#" + route[4]);
if (preset) el("target").value = preset.label;

function status() {
  const errors = {
    invalid: t(
      "Enter a public GitHub issue URL or owner/repo#123.",
      "请填公开 GitHub Issue 链接或 owner/repo#123。",
    ),
    pr: t(
      "That is a pull request. Choose an issue.",
      "这是拉取请求，请换成 Issue。",
    ),
    missing: t(
      "Check the number and public visibility.",
      "请核对编号和公开状态。",
    ),
    limited: t(
      "GitHub request limit reached. Try again later.",
      "GitHub 暂时限制了请求，请稍后重试。",
    ),
    offline: t(
      "Could not reach GitHub. Check your connection and retry.",
      "暂时无法连接 GitHub，请检查网络后重试。",
    ),
  };
  el("load").disabled = !!pending;
  el("example").disabled = !!pending;
  text(
    "notice",
    pending
      ? t("Reading from GitHub…", "正在读取 GitHub…")
      : errors[error] || "",
  );
}

function render() {
  document.documentElement.lang = t("en", "zh-CN");
  text("language", t("中文", "English"));
  text("headline", t("to team brief", "派单台"));
  text(
    "intro",
    t(
      "Choose what your QA team will see. Prepare a draft here, then dispatch from your local office.",
      "挑出团队需要的原文，写下验收要求。先在这里准备草稿，再回本机办公室派发。",
    ),
  );
  text(
    "targetLabel",
    t(
      "Public issue link or owner/repo#123",
      "公开 Issue 链接或 owner/repo#123",
    ),
  );
  text("load", t("Read issue", "读取 Issue"));
  text("example", t("Read Pixel Crew #1", "读取 Pixel Crew #1"));
  text("reset", t("Start over", "重新选单"));
  text("original", t("View #1 on GitHub ↗", "去 GitHub 看 #1 ↗"));
  text(
    "privacy",
    t(
      "Read requests the title and body from GitHub without signing in. No comments, model calls or posts.",
      "点击读取后，浏览器匿名向 GitHub 请求标题和正文。不读取评论，不调用模型，不发帖。",
    ),
  );
  text("how", t("Try a keyboard request", "试试一张快捷键工单"));
  text(
    "instructions",
    t(
      "Read Pixel Crew #1. Keep just Scope and add a check for keyboard focus. You can copy the brief or save it as plain text.",
      "读取 Pixel Crew #1，只保留 Scope，补充键盘焦点的验收要求。草稿可以复制或保存为文本。",
    ),
  );
  text(
    "recording",
    t("Watch a recorded QA handoff →", "看一张质量部工单实录 →"),
  );
  el("recording").href = desktop
    ? "review.html#" + lang()
    : "./#" + lang() + "/parallel";
  text("team", t("Default QA team", "默认质量保障部"));
  text("calls", t("4 calls · +3 for revision", "4 次调用 · 返工再加 3 次"));
  text("assign", t("QA lead", "质量主管"));
  text(
    "brief",
    t("Splits the brief after local dispatch.", "本机派单后拆分任务。"),
  );
  text("pair", t("Review A + Review B", "审查员 A 和 B"));
  text(
    "parallel",
    t("Work in parallel on the assigned checks.", "按主管分工并行审查。"),
  );
  text("review", t("Lead → You", "主管复核 → 你来验收"));
  text(
    "deliver",
    t(
      "Check the plan, open questions and acceptance steps.",
      "核对方案、待确认问题和验收步骤。",
    ),
  );
  text("share", t("Copy issue link", "复制选单链接"));
  text(
    "shareHint",
    t(
      "This link only prefills the issue number and repository. Readers fetch the latest text. Your edits stay here.",
      "链接只预填仓库和编号。对方点读取后看到最新原文，你的选段和批注留在本页。",
    ),
  );
  el("fallback").setAttribute("aria-label", t("Issue link", "选单链接"));
  el("fallback").hidden = true;
  text("choose", t("Include in the brief", "引用哪些内容"));
  text(
    "focusLabel",
    t("Your acceptance criteria · optional", "补充验收要求 · 可选"),
  );
  el("focus").placeholder = t(
    "What would you need to see?",
    "什么结果能让你批准？",
  );
  text("jump", t("Review draft", "核对派单草稿"));
  text("goalLabel", t("Your draft", "派单草稿"));
  text(
    "trim",
    t(
      "Excerpt only. Deselect sections to bring later text into view.",
      "正文已截断。取消部分勾选，可为后文留出空间。",
    ),
  );
  text("copy", t("Copy draft", "复制草稿"));
  text("save", t("Save .txt", "保存 .txt"));
  text("local", t("Take it to your local office", "带回本机办公室"));
  text(
    "run",
    t(
      "In a terminal with Node.js 24+ or 22.x from 22.13, run this command. Use npx.cmd on Windows.",
      "在终端运行以下命令，需要 Node.js 24 及以上或 22.13 起的 22.x。Windows 请用 npx.cmd。",
    ),
  );
  if (desktop) {
    text(
      "run",
      t(
        "In the extracted Pixel Crew folder, use Node.js 24+ or 22.x from 22.13 to start the office.",
        "在解压后的 Pixel Crew 目录中启动办公室，需要 Node.js 24 及以上或 22.13 起的 22.x。",
      ),
    );
    el("run").nextElementSibling.textContent = "node office/cli.mjs --open";
  }
  text(
    "next",
    t(
      "New job → GitHub Issue. Preview the same issue and replace the goal with your copied draft. Check the team, inputs and tools before dispatch. Models can cost money. Approval stays local.",
      "选「派发任务 → GitHub Issue」，预览同一张单，用复制的草稿替换目标。派发前核对人员、输入和工具。模型可能收费，验收结果保存在本机。",
    ),
  );
  text("project", t("Project on GitHub ↗", "GitHub 仓库 ↗"));
  text("guide", t("Issue workflow ↗", "Issue 派单指南 ↗"));
  el("guide").href =
    "https://github.com/BingGuanqi/pixel-crew" +
    t(
      "#plan-a-github-issue",
      "/blob/main/README.zh-CN.md#从-github-issue-派单",
    );
  status();
  if (current) {
    for (const part of parts)
      part.label.textContent = part.name || t("Opening text", "开头正文");
    preview();
  }
}

// Treat headings as text boundaries, never render the supplied Markdown.
// Keep fenced code together and bound the number of selection controls.
function sections(body) {
  if (!body) return [];
  const chunks = [];
  const hasHeadings = /^ {0,3}#{1,6}[ \t]+.+$/m.test(body);
  let blank = false;
  let fence = "";
  for (const line of body.split("\n")) {
    const heading = !fence && /^ {0,3}#{1,6}[ \t]+(.+)$/.exec(line);
    const paragraph = !hasHeadings && !fence && blank && line.trim();
    if (!chunks.length || ((heading || paragraph) && chunks.length < 60)) {
      const name = heading ? heading[1] : hasHeadings ? "" : line;
      chunks.push({ name: Array.from(name).slice(0, 80).join(""), lines: [] });
    }
    blank = !line.trim();
    chunks.at(-1).lines.push(line);
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1].startsWith(fence) && !marker[2].trim()) fence = "";
    }
  }
  return chunks.map(({ lines, name }) => {
    const row = document.createElement("label"),
      box = document.createElement("input"),
      label = document.createElement("span");
    box.type = "checkbox";
    box.checked = true;
    box.onchange = preview;
    row.append(box, label);
    el("sections").append(row);
    return { name, label, box, content: lines.join("\n") };
  });
}

function preview() {
  text("message", "");
  const chosen = parts.filter((part) => part.box.checked);
  text(
    "toggle",
    chosen.length === parts.length
      ? t("Title only", "只留标题")
      : t("Include all", "全选"),
  );
  const body = chosen
    .map((part) => part.content)
    .join("\n")
    .trim();
  const { goal, truncated } = issueDraft(
    { ...current, body },
    english,
    el("focus").value,
  );
  el("goal").value = goal;
  el("goal").scrollTop = 0;
  text("count", goal.length + " / 4000");
  el("trim").hidden = !truncated;
}
function show(issue) {
  current = issue;
  for (const id of ["materials", "draft"]) el(id).hidden = !issue;
  for (const id of ["steps", "entry"]) el(id).hidden = !!issue;
  el("draft").querySelector("details").open = false;
  el("sections").replaceChildren();
  el("focus").value = "";
  el("fallback").value = "";
  el("goal").value = "";
  el("source").removeAttribute("href");
  text("title", issue?.title || "");
  text("source", issue?.label || "");
  parts = sections(issue?.body);
  for (const id of ["toggle", "choose", "sections"])
    el(id).hidden = !parts.length;
  if (issue) {
    el("source").href = issue.url;
    el("target").value = issue.label;
    el("title").focus({ preventScroll: true });
  } else {
    el("target").value = "";
    history.replaceState(null, "", "#" + lang());
    el("target").focus();
  }
  render();
}
el("entry").onsubmit = async (event) => {
  event.preventDefault();
  if (current || pending) return;
  const controller = new AbortController();
  pending = controller;
  error = "";
  status();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const item = await readIssue(el("target").value, controller.signal);
    if (pending === controller) {
      if (preset && preset.label !== item.label)
        history.replaceState(null, "", "#" + lang());
      show(item);
    }
  } catch (e) {
    if (pending === controller)
      error = ["invalid", "pr", "limited", "missing"].includes(e.message)
        ? e.message
        : "offline";
  } finally {
    clearTimeout(timer);
    if (pending === controller) {
      pending = null;
      status();
    }
  }
};
el("target").oninput = () => {
  pending?.abort();
  pending = null;
  error = "";
  status();
};
el("example").onclick = () => {
  el("target").value = sample;
  el("entry").requestSubmit();
};
el("reset").onclick = () => show(null);
el("toggle").onclick = () => {
  const all = parts.every((part) => part.box.checked);
  for (const part of parts) part.box.checked = !all;
  preview();
};
el("focus").oninput = preview;
el("jump").onclick = () => {
  el("goal").focus({ preventScroll: true });
  el("draft").scrollIntoView({ block: "nearest" });
};
el("language").onclick = () => {
  english = !english;
  history.replaceState(
    null,
    "",
    !desktop && preset && el("target").value === preset.label
      ? stageLink(preset)
      : "#" + lang(),
  );
  render();
};
async function copyText(field, feedback, success) {
  const value = field.value;
  try {
    await navigator.clipboard.writeText(value);
    if (value === field.value) text(feedback, success);
  } catch {
    if (value !== field.value) return;
    field.hidden = false;
    field.select();
    text(
      feedback,
      t("Text selected. Copy it manually.", "已选中内容，请手动复制。"),
    );
  }
}
el("copy").onclick = () =>
  copyText(el("goal"), "message", t("Draft copied.", "已复制草稿。"));
el("share").onclick = () => {
  el("fallback").value = stageLink(current);
  copyText(
    el("fallback"),
    "shareHint",
    t(
      "Copied the issue link without your edits.",
      "已复制选单链接，未包含你的编辑。",
    ),
  );
};
el("save").onclick = () => {
  const link = el("download");
  const url = URL.createObjectURL(
    new Blob([el("goal").value], { type: "text/plain;charset=utf-8" }),
  );
  link.href = url;
  link.download = "pixel-crew-issue-" + current.number + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
render();
