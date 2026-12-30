"use strict";
const $ = (id) => document.getElementById(id);
const hasHandoff = typeof handoffPage === "function";
const slots = Array.from(document.querySelectorAll(".slot"));
let zh =
  location.hash === "#zh" ||
  (location.hash !== "#en" && /^zh/i.test(navigator.language));
const text = (en, cn) => (zh ? cn : en);
const versions = [0, 0];
// Keep one accepted manifest per side until a replacement succeeds.
// Never compare or export a previous input while an error is unresolved.
const inputs = [null, null];
const issues = [null, null];
const limit = 1_000_000;
const title = (i) =>
  hasHandoff && !i && !inputs.some(Boolean)
    ? text("Your own package.json", "自己的 package.json")
    : i
      ? text("New version", "新版本")
      : text("Baseline", "基准版本");
const describe = (f) =>
  [
    f.name || text("Unnamed project", "未命名项目"),
    f.version,
    f.filename || text("Pasted JSON", "粘贴的 JSON"),
  ]
    .filter(Boolean)
    .join(" · ");
function hint(issue) {
  switch (issue) {
    case "loading":
      return text("Reading…", "正在读取…");
    case "size":
      return text("Choose a file up to 1 MB.", "请选择不超过 1 MB 的文件。");
    case "multiple":
      return text(
        "Drop one file on each side.",
        "每侧只放一份文件，请分开放入。",
      );
    case "read":
      return text(
        "Could not read the file. Choose it again or paste its contents.",
        "无法读取文件。请重选文件，或粘贴内容。",
      );
    case "lock":
      return text(
        "This is a lockfile. Use package.json from the same project.",
        "这是依赖锁文件。请改用同一项目的 package.json。",
      );
    case "json":
      return text(
        "Invalid JSON. Copy the entire package.json, including both braces.",
        "JSON 格式有误。请复制完整的 package.json，保留首尾花括号。",
      );
    case "manifest":
      return text(
        "Expected a package.json with a project name, version, scripts or dependencies.",
        "请使用含项目名、版本、脚本或依赖的 package.json。",
      );
    case "fields":
      return text(
        "Check that scripts and dependencies map each name to a string.",
        "请检查脚本和依赖声明，每个条目的值都应为字符串。",
      );
    default:
      return text(
        "Drop a JSON file here · up to 1 MB",
        "拖入 JSON 文件 · 最大 1 MB",
      );
  }
}
const names = () => ({
  added: text("Added", "新增"),
  changed: text("Changed", "修改"),
  removed: text("Removed", "移除"),
});
const comparison = () =>
  !issues.some(Boolean) && inputs.every(Boolean)
    ? compareFields(inputs[0].fields, inputs[1].fields)
    : null;
const mismatch = () => inputs[0].name !== inputs[1].name;
const add = (parent, tag, label, cls = "") => {
  const item = document.createElement(tag);
  item.className = cls;
  item.textContent = label;
  parent.append(item);
  return item;
};
const refreshHandoff = hasHandoff ? handoffPage() : null;
function render() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  $("lang").textContent = zh ? "English" : "中文";
  $("heading").textContent = text(
    "Hand off a project or compare changes",
    "生成项目交接单或对比变更",
  );
  $("intro").textContent = text(
    "Choose or paste one package.json to review a handoff and draft follow-up tasks. Add another to compare scripts and direct dependencies.",
    "任选一侧放入或粘贴一份 package.json，验收交接单或起草跟进任务。再加一份，对比脚本和直接依赖。",
  );
  $("privacy").textContent = text(
    "Offline · No uploads, saved inputs or project script execution",
    "本机离线处理 · 不上传、不保存输入文件、不执行项目脚本",
  );
  $("swap").textContent = text("Swap files ⇄", "交换文件 ⇄");
  $("clear").textContent = text("Clear", "清空");
  $("review").textContent = text("Review ↓", "查看结果 ↓");
  $("swap").disabled = inputs.every((f) => !f) || issues.some(Boolean);
  slots.forEach((slot, i) => {
    const f = inputs[i],
      issue = issues[i];
    const ready = f && !issue;
    const error = issue && issue !== "loading";
    slot.querySelector("h2 span").textContent = title(i);

    const action = ready
      ? text("Replace file", "更换文件")
      : text("Choose file", "选择文件");
    slot.querySelector(".pick span").textContent = action;
    slot
      .querySelector("input")
      .setAttribute("aria-label", action + " · " + title(i));
    slot.querySelector(".paste").textContent = text("Paste JSON", "粘贴 JSON");
    slot
      .querySelector(".paste")
      .setAttribute(
        "aria-label",
        text("Paste JSON", "粘贴 JSON") + " · " + title(i),
      );
    slot.classList.toggle("ready", !!ready);
    slot.classList.toggle("error", !!error);
    slot.querySelector("p").textContent = ready ? describe(f) : hint(issue);
    const previous = slot.querySelector(".previous");
    const restore = slot.querySelector(".restore");
    previous.hidden = restore.hidden = !(error && f);
    previous.textContent = previous.hidden
      ? ""
      : text("Previous · ", "上一份 · ") + describe(f);
    restore.textContent = text("Restore previous input", "恢复上一份");
    restore.setAttribute("aria-label", restore.textContent + " · " + title(i));
  });
  renderReport();
  renderBrief();
  refreshHandoff?.();
}
// Reuse the diff while typing in the search field.
// The export uses the same matches as the pager, including later pages.
let changes = null;
let report = null;
function renderReport() {
  changes = comparison();
  report = null;
  $("report").hidden = $("review").hidden = !changes;
  $("rows").replaceChildren();
  $("stats").replaceChildren();
  $("warning").textContent = "";
  $("summary").textContent = "";
  $("range").textContent = "";
  $("back").textContent = text("Back to filters ↑", "返回筛选 ↑");
  if (!changes) return;
  const total = count(changes);
  $("summary").textContent = total
    ? text("Manifest changes", "清单变更")
    : text("No script or dependency changes", "脚本和依赖声明没有变化");
  if (mismatch())
    $("warning").textContent = text(
      "Project names differ. Check the files before sharing.",
      "项目名称不同，请核对文件后再分享。",
    );
  $("notice").textContent = text(
    "Reports include matching names across all pages. Check for private names before sharing.",
    "报告包含所有页面中符合筛选条件的条目名，分享前请核对是否含私有名称。",
  );
  $("filters").hidden = !total;
  $("query").placeholder = text("Search by entry name", "搜索脚本或依赖名");
  $("query").setAttribute("aria-label", $("query").placeholder);
  $("stats").setAttribute("aria-label", text("Filter changes", "筛选变更"));
  $("reset").textContent = text("Reset", "重置");
  $("prev").title = text("Previous page", "上一页");
  $("next").title = text("Next page", "下一页");
  for (const id of ["prev", "next"])
    $(id).setAttribute("aria-label", $(id).title);
  for (const [key, label] of Object.entries({
    all: text("All", "全部"),
    ...names(),
  })) {
    const button = add(
      $("stats"),
      "button",
      label + " " + (key === "all" ? total : changes[key].length),
      key,
    );
    button.dataset.kind = key;
    button.onclick = () => {
      kind = key;
      page = 0;
      showPage();
    };
  }
  showPage();
}

const pageSize = 50;
let kind = "all",
  page = 0;
const count = (groups) =>
  Object.values(groups).reduce((n, rows) => n + rows.length, 0);
function filtered(changes) {
  const term = $("query").value.trim().toLowerCase();
  return Object.fromEntries(
    Object.entries(changes).map(([key, rows]) => [
      key,
      kind !== "all" && kind !== key
        ? []
        : term
          ? rows.filter(([, name]) => name.toLowerCase().includes(term))
          : rows,
    ]),
  );
}
function showPage() {
  if (!changes) return;
  const matches = filtered(changes);
  const size = count(matches);
  const start = page * pageSize;
  const end = Math.min(size, start + pageSize);
  const active = kind !== "all" || !!$("query").value.trim();
  report = { matches, active };
  $("save").textContent = active
    ? text("Download matches", "下载筛选结果") + " · " + size
    : text("Download report", "下载报告");
  $("save").disabled = active && !size;
  $("reset").hidden = !active;
  for (const button of $("stats").children)
    button.setAttribute("aria-pressed", String(button.dataset.kind === kind));
  $("range").textContent = size
    ? start + 1 + "–" + end + " / " + size
    : text("No matches", "没有匹配的变更");
  $("back").hidden = size <= pageSize;
  $("prev").hidden = $("next").hidden = size <= pageSize;
  $("prev").setAttribute("aria-disabled", String(start === 0));
  $("next").setAttribute("aria-disabled", String(end >= size));
  $("rows").replaceChildren();
  let offset = 0;
  for (const [key, label] of Object.entries(names())) {
    const rows = matches[key];
    const first = Math.max(0, start - offset);
    const last = Math.min(rows.length, end - offset);
    for (let i = first; i < last; i++) {
      const [field, name] = rows[i];
      const row = add($("rows"), "div", "", "entry");
      add(row, "b", label, key);
      add(row, "code", name);
      add(row, "small", field);
    }
    offset += rows.length;
  }
}
function resetFilters() {
  $("query").value = "";
  page = 0;
  kind = "all";
}
$("query").oninput = () => {
  page = 0;
  showPage();
};
$("reset").onclick = () => {
  resetFilters();
  showPage();
  $("query").focus();
};
for (const [button, delta] of [
  [$("prev"), -1],
  [$("next"), 1],
]) {
  button.onclick = () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    page += delta;
    showPage();
  };
}
function review() {
  $("summary").focus({ preventScroll: true });
  $("report").scrollIntoView({ block: "start" });
}
$("review").onclick = review;
$("back").onclick = () => {
  $("query").focus({ preventScroll: true });
  $("report").scrollIntoView({ block: "start" });
};
function parseManifest(raw, filename) {
  let pkg;
  try {
    pkg = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    return { error: "json" };
  }
  if (!pkg || typeof pkg !== "object" || Array.isArray(pkg))
    return { error: "manifest" };
  if (Object.hasOwn(pkg, "lockfileVersion")) return { error: "lock" };
  if (
    !["name", "scripts", "dependencies", "devDependencies", "version"].some(
      (k) => Object.hasOwn(pkg, k),
    ) ||
    [pkg.name, pkg.version].some(
      (x) => x !== undefined && typeof x !== "string",
    )
  )
    return { error: "manifest" };
  try {
    return {
      fields: declarations(pkg),
      name: pkg.name,
      version: pkg.version,
      filename,
    };
  } catch {
    return { error: "fields" };
  }
}
async function readFile(files) {
  if (files.length !== 1) return { error: "multiple" };
  const file = files[0];
  if (file.size > limit) return { error: "size" };
  try {
    return parseManifest(await file.text(), file.name);
  } catch {
    return { error: "read" };
  }
}
function replaceInput(i, result) {
  resetFilters();
  versions[i]++;
  issues[i] = result.error || null;
  if (!result.error) inputs[i] = result;
  render();
}
async function loadFile(i, files) {
  const token = ++versions[i];
  resetFilters();
  issues[i] = "loading";
  render();
  const result = await readFile(files);
  if (token !== versions[i]) return;
  replaceInput(i, result);
  if (hasHandoff && !result.error && !$("handoff").hidden && $("report").hidden)
    $("briefJump").click();
}

const dialog = $("pasteDialog");
const draft = $("draft");
let editing;
function openPaste(i) {
  editing = i;
  $("pasteTitle").textContent =
    title(i) + text(" · Paste JSON", " · 粘贴 JSON");
  $("pasteHelp").textContent = text(
    "Paste the complete package.json from GitHub or your editor. Up to 1 MB. The text stays on this device.",
    "粘贴从 GitHub 或编辑器复制的完整 package.json。最多 1 MB，内容仅在本机处理。",
  );
  $("pasteHelp").textContent += text(
    " Use Ctrl+Enter or ⌘+Enter to apply.",
    " 按 Ctrl + Enter 或 ⌘ + Enter 应用。",
  );
  $("cancel").textContent = text("Cancel", "取消");
  $("apply").textContent = text("Use JSON", "使用这份清单");
  dialog.showModal();
}
function closePaste() {
  draft.value = "";
  $("pasteError").textContent = "";
  dialog.close();
}
$("cancel").onclick = closePaste;
dialog.oncancel = closePaste;
draft.onkeydown = (event) => {
  if (
    event.key !== "Enter" ||
    !(event.ctrlKey || event.metaKey) ||
    event.isComposing ||
    event.repeat
  )
    return;
  event.preventDefault();
  $("apply").click();
};
draft.oninput = () => ($("pasteError").textContent = "");
$("apply").onclick = () => {
  const result =
    new Blob([draft.value]).size > limit
      ? { error: "size" }
      : parseManifest(draft.value);
  if (result.error) {
    $("pasteError").textContent = hint(result.error);
    draft.focus();
    return;
  }
  replaceInput(editing, result);
  closePaste();
  if (!$("report").hidden) review();
  else if (hasHandoff && !$("handoff").hidden) $("briefJump").click();
  else slots[1 - editing].querySelector(".paste").focus();
};
avatar($("logo"), 1);
if (!hasHandoff) avatar($("boss"), 8);
slots.forEach((slot, i) => {
  avatar(slot.querySelector("canvas"), i ? 5 : 2);
  const file = slot.querySelector("input");
  slot.querySelector(".paste").onclick = () => openPaste(i);
  slot.querySelector(".restore").onclick = () => {
    replaceInput(i, inputs[i]);
    file.focus();
  };
  file.onchange = () => {
    if (file.files.length) loadFile(i, Array.from(file.files));
    file.value = "";
  };
  slot.ondragover = (e) => {
    e.preventDefault();
    slot.classList.add("hover");
  };
  slot.ondragleave = () => slot.classList.remove("hover");
  slot.ondrop = (e) => {
    e.preventDefault();
    slot.classList.remove("hover");
    loadFile(i, Array.from(e.dataTransfer.files));
  };
});
window.ondragover = window.ondrop = (e) => e.preventDefault();
$("lang").onclick = () => {
  zh = !zh;
  if (hasHandoff) history.replaceState(null, "", zh ? "#zh" : "#en");
  render();
};
$("clear").onclick = () => {
  resetFilters();
  inputs.fill(null);
  issues.fill(null);
  versions[0]++;
  versions[1]++;
  render();
};
$("swap").onclick = () => {
  if (issues.some(Boolean)) return;
  resetFilters();
  inputs.reverse();
  render();
};
$("save").onclick = () => {
  if (!report || $("save").disabled) return;
  const { matches, active } = report;
  const title = active
    ? text("Filtered manifest changes", "清单变更（筛选结果）")
    : $("summary").textContent;
  const lines = [title, $("warning").textContent];
  for (const [k, label] of Object.entries(names())) {
    lines.push("", label + " " + matches[k].length);
    for (const [field, name] of matches[k])
      lines.push(field + " · " + JSON.stringify(name));
  }
  saveText(
    active ? "pixel-crew-filtered.txt" : "pixel-crew-changes.txt",
    lines.join("\n"),
  );
};
function saveText(filename, content) {
  const link = document.createElement("a");
  link.download = filename;
  link.href = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Decisions belong to a parsed input, never to a name or version string.
// A baseline-only edit must not rewrite a review of the new side.
let signoff;
let copyVersion = 0;
function closeTask() {
  copyVersion++;
  $("followUp").hidden = true;
  $("taskText").value = "";
  $("copyStatus").textContent = "";
}
function addDecision(card, label, index, update) {
  const group = add(card, "div", "", "decision");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  for (const [key, caption] of [
    ["checked", text("Checked", "已核对")],
    ["follow", text("Follow up", "需跟进")],
  ]) {
    const btn = add(group, "button", caption, key);
    btn.onclick = () => {
      signoff.picks[index] = signoff.picks[index] === key ? null : key;
      signoff.approved = false;
      signoff.draft = false;
      update();
    };
  }
  return group;
}
function taskDraft(items) {
  const task = [
    text("# Handoff follow-up", "# 交接跟进任务"),
    "",
    text(
      "Use available evidence from the current project’s package.json or documentation to answer only the questions below. Do not run scripts or change files.",
      "请根据能看到的项目清单或文档，只回答以下待跟进事项。不要执行脚本或修改文件。",
    ),
  ];
  for (const { section, check } of items)
    task.push(...section, "", "- [ ] " + check);
  task.push(
    "",
    text(
      "For each item, cite the file and section behind your answer. Flag missing evidence and suggest a next step. Do not include secrets or claim a check ran.",
      "逐项列出结论和依据的文件与段落。证据不足时说明还缺什么，并给出下一步。不要包含密钥，不要声称已执行检查。",
    ),
    "",
  );
  return task.join("\n");
}
function renderDecision(items, header, footer) {
  const { picks, approved, draft } = signoff;
  const flagged = items.filter((_, i) => picks[i] === "follow");
  const reviewed = picks.filter(Boolean).length;
  const ready = reviewed === items.length && !flagged.length;
  const action = $("managerAction");
  action.classList.toggle("reopen", approved);
  $("saveApproval").hidden = !approved;
  $("saveApproval").textContent = text("Save approval .md", "下载验收单 .md");
  const follow = text("Follow up", "需跟进");
  const lines = [...header];
  const verdict = text("Handoff approved by the reviewer", "交接单已人工批准");
  if (approved) lines.push("", "**" + verdict + "**");
  for (const [i, { section, check, group }] of items.entries()) {
    const pick = picks[i];
    for (const btn of group.children)
      btn.setAttribute("aria-pressed", String(btn.className === pick));
    lines.push(
      ...section,
      "",
      "- [" +
        (pick === "checked" ? "x" : " ") +
        "] " +
        (pick === "follow" ? follow + " · " : "") +
        check,
    );
  }
  $("briefText").textContent = [...lines, ...footer].join("\n");
  $("briefSave").textContent = approved
    ? text("Download approval .md", "下载验收单 .md")
    : text("Download .md", "下载交接单 .md");
  $("progress").textContent = approved
    ? verdict
    : text("Your review · ", "经理验收 · ") +
      reviewed +
      " / " +
      items.length +
      (flagged.length ? " · " + follow + " " + flagged.length : "");
  $("decisionHint").textContent = approved
    ? text(
        "Download your record before closing. This is not a test result.",
        "关闭前请下载留存。仅批准交接内容，不代表测试通过。",
      )
    : flagged.length
      ? text(
          "The draft includes only flagged items. Nothing is sent.",
          "草稿只包含需跟进项，不会自动发送。",
        )
      : ready
        ? text(
            "All items checked. Approve the handoff when ready.",
            "已核对全部事项，请确认是否批准交接。",
          )
        : text(
            "Check each item or flag it for follow-up. Click again to undo.",
            "逐项核对或标记需跟进，再点一次可撤销。",
          );
  action.disabled = !ready && !flagged.length;
  action.textContent = flagged.length
    ? draft
      ? text("Hide draft", "收起草稿")
      : text("Draft follow-up", "生成跟进任务")
    : approved
      ? text("Reopen review", "重新验收")
      : text("Approve handoff", "批准交接");
  action.removeAttribute("aria-expanded");
  action.removeAttribute("aria-controls");
  if (flagged.length) {
    action.setAttribute("aria-expanded", String(draft));
    action.setAttribute("aria-controls", "followUp");
  }
  closeTask();
  if (draft) {
    $("taskHint").textContent = text(
      "Copy this draft into a new Pixel Crew job or send it to a teammate yourself.",
      "复制到 Pixel Crew 的「交办目标」，或自行交给同事。",
    );
    $("copyTask").textContent = text("Copy task", "复制任务");
    $("saveTask").textContent = text("Save task .md", "下载任务 .md");
    $("taskText").value = taskDraft(flagged);
    $("followUp").hidden = false;
    $("taskText").setSelectionRange(0, 0);
    $("taskText").scrollTop = 0;
  }
  action.onclick = () => {
    if (flagged.length) signoff.draft = !signoff.draft;
    else if (ready) signoff.approved = !signoff.approved;
    renderDecision(items, header, footer);
    if (signoff.draft) $("taskText").focus();
  };
}
$("saveTask").onclick = () => {
  if (!$("followUp").hidden)
    saveText("pixel-crew-follow-up.md", $("taskText").value);
};
$("copyTask").onclick = async () => {
  if ($("followUp").hidden) return;
  const version = ++copyVersion;
  const box = $("taskText");
  try {
    await navigator.clipboard.writeText(box.value);
    if (version === copyVersion)
      $("copyStatus").textContent = text("Copied", "已复制");
  } catch {
    if (version !== copyVersion) return;
    box.focus();
    box.select();
    $("copyStatus").textContent = text(
      "Text selected. Copy it manually or save the file.",
      "已选中文本，请手动复制或下载文件。",
    );
  }
};
avatar($("managerFace"), 8);

// Never interpolate manifest text into the brief. Even a script name can be
// private. Match an exact, bounded vocabulary and count everything else.
function renderBrief() {
  const side = inputs[1] ? 1 : 0;
  const file = inputs[side];
  const available = file && !issues.some(Boolean);
  $("briefJump").hidden = $("handoff").hidden = !available;
  $("roles").replaceChildren();
  for (const id of ["briefText", "inventory", "briefOrigin", "briefNote"])
    $(id).textContent = "";
  closeTask();
  $("managerAction").onclick = null;
  $("saveApproval").hidden = true;
  if (signoff?.file !== file)
    signoff = file ? { file, picks: [], approved: false, draft: false } : null;
  if (!available) {
    $("progress").textContent = $("decisionHint").textContent = "";
    $("managerAction").disabled = true;
    $("briefPreview").open = false;
    return;
  }
  const { scripts, dependencies, devDependencies } = file.fields;
  const keys = new Set(scripts.map(([name]) => name));
  const profiles = [
    [
      1,
      text("Launch", "启动"),
      ["dev", "start", "serve", "preview"],
      text(
        "Confirm the local entry point and required settings.",
        "确认本地启动入口和所需配置。",
      ),
      text("Find out how to start this project locally.", "核对本地启动方式。"),
    ],
    [
      5,
      text("Check", "检查"),
      ["test", "lint", "check", "typecheck"],
      text(
        "Confirm which checks are required and record their results.",
        "确认必做的检查并记录结果。",
      ),
      text(
        "Ask which checks apply before handoff.",
        "询问交接前需要做哪些检查。",
      ),
    ],
    [
      8,
      text("Build", "构建"),
      ["build", "compile", "bundle"],
      text(
        "Confirm the build target and output folder.",
        "确认构建目标和输出目录。",
      ),
      text("Check whether a build is needed.", "核对是否需要构建。"),
    ],
  ];
  const heading = text("Project handoff", "项目交接单");
  $("briefTitle").textContent = heading;
  $("briefOrigin").textContent = title(side) + " · package.json";
  $("briefJump").textContent =
    (changes ? text("New version handoff", "新版交接单") : heading) + " ↓";
  $("briefLabel").textContent = text("Preview Markdown", "预览 Markdown");
  const inventory = [
    text("Scripts ", "脚本 ") + scripts.length,
    text("Dependencies ", "运行依赖 ") + dependencies.length,
    text("Dev dependencies ", "开发依赖 ") + devDependencies.length,
  ].join(" · ");
  $("inventory").textContent = inventory;
  const disclaimer = text(
    "Only declarations were read. No scripts ran.",
    "仅核对了清单声明，未执行任何脚本。",
  );
  const header = ["# " + heading, "", inventory, "", disclaimer];
  const items = [];
  const update = () => renderDecision(items, header, footer);
  let shown = 0;
  for (const [face, label, names, present, absent] of profiles) {
    const card = add($("roles"), "section", "", "role");
    const head = add(card, "h3", "");
    const icon = add(head, "canvas", "");
    icon.setAttribute("aria-hidden", "true");
    avatar(icon, face);
    head.append(label);
    const found = names.filter((name) => keys.has(name));
    const hooks = found
      .flatMap((name) => ["pre" + name, "post" + name])
      .filter((name) => keys.has(name));
    shown += found.length + hooks.length;
    const section = ["", "## " + label, ""];
    if (found.length) {
      const tags = add(card, "div", "");
      for (const name of found) add(tags, "code", name);
      section.push(found.map((name) => "`" + name + "`").join(" · "));
    } else {
      const missing = text("No common name found", "未匹配常用名称");
      add(card, "p", missing);
      section.push(missing);
    }
    if (hooks.length) {
      const hint = text("Related names · ", "相关名称 · ") + hooks.join(" · ");
      add(card, "p", hint);
      section.push("", hint);
    }
    const check = found.length ? present : absent;
    add(card, "p", check);
    items.push({
      section,
      check,
      group: addDecision(card, label, items.length, update),
    });
  }
  const hidden =
    text("Other script names omitted · ", "其余未列出的脚本名 · ") +
    (scripts.length - shown);
  const note = text(
    "Groups are based on common names. Review the definitions before use.",
    "分组只按常用名称匹配，使用前请核对定义。",
  );
  $("briefNote").textContent =
    hidden + text(". ", "。") + note + " " + disclaimer;
  const footer = ["", hidden, "", note, ""];
  update();
}
$("briefJump").onclick = () => {
  $("briefTitle").focus({ preventScroll: true });
  $("handoff").scrollIntoView({ block: "start" });
};
$("briefSave").onclick = () => {
  if (!$("handoff").hidden && $("briefText").textContent)
    saveText(
      signoff.approved ? "pixel-crew-approved.md" : "pixel-crew-handoff.md",
      $("briefText").textContent,
    );
};
$("saveApproval").onclick = () => {
  if (signoff?.approved) $("briefSave").click();
};
render();
