"use strict";
const $ = (id) => document.getElementById(id);
const slots = Array.from(document.querySelectorAll(".slot"));
let zh = navigator.language.toLowerCase().startsWith("zh");
const text = (en, cn) => (zh ? cn : en);
const versions = [0, 0];
// Keep one accepted manifest per side until a replacement succeeds.
// Never compare or export a previous input while an error is unresolved.
const inputs = [null, null];
const issues = [null, null];
const limit = 1_000_000;
const title = (i) =>
  i ? text("New version", "新版本") : text("Baseline", "基准版本");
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
function render() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  $("lang").textContent = zh ? "English" : "中文";
  $("heading").textContent = text(
    "What changed in your project?",
    "项目清单改了什么？",
  );
  $("intro").textContent = text(
    "Choose or paste two package.json files. See which scripts and direct dependencies were added, changed or removed.",
    "选择或粘贴两份 package.json，查看脚本、运行依赖和开发依赖的新增、修改和移除情况。",
  );
  $("privacy").textContent = text(
    "Local only · No uploads, saved inputs or project script execution",
    "仅本机对比 · 不上传、不保存输入文件、不执行项目脚本",
  );
  $("swap").textContent = text("Swap files ⇄", "交换文件 ⇄");
  $("clear").textContent = text("Clear", "清空");
  $("save").textContent = text("Download report", "下载报告");
  $("swap").disabled = inputs.every((f) => !f) || issues.some(Boolean);
  slots.forEach((slot, i) => {
    const f = inputs[i],
      issue = issues[i];
    const ready = f && !issue;
    const error = issue && issue !== "loading";
    slot.querySelector("h2 span").textContent = title(i);
    slot.querySelector("input").setAttribute("aria-label", title(i));
    slot.querySelector(".pick span").textContent = ready
      ? text("Replace file", "更换文件")
      : text("Choose file", "选择文件");
    slot.querySelector(".paste").textContent = text("Paste JSON", "粘贴 JSON");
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
  });
  const changes = comparison();
  $("report").hidden = !changes;
  $("rows").replaceChildren();
  $("stats").replaceChildren();
  $("warning").textContent = "";
  $("summary").textContent = "";
  if (!changes) return;
  const total = Object.values(changes).reduce(
    (sum, items) => sum + items.length,
    0,
  );
  $("summary").textContent = total
    ? text("Manifest changes", "清单变更")
    : text("No script or dependency changes", "脚本和依赖声明没有变化");
  if (mismatch())
    $("warning").textContent = text(
      "Project names differ. Check the files before sharing.",
      "项目名称不同，请核对文件后再分享。",
    );
  let shown = 0;
  for (const [k, label] of Object.entries(names())) {
    add($("stats"), "span", label + " " + changes[k].length, k);
    for (const [field, name] of changes[k]) {
      if (++shown > 300) break;
      const row = add($("rows"), "div", "", "entry");
      add(row, "b", label, k);
      add(row, "code", name);
      add(row, "small", field);
    }
  }
  if (total > 300)
    add(
      $("rows"),
      "p",
      text(
        "Showing 300 entries. Download for all changes.",
        "页面展示前 300 条，下载可查看全部变更。",
      ),
    );
  add(
    $("rows"),
    "p",
    text(
      "The report contains entry names only. Check for private names before sharing.",
      "报告只列条目名称。分享前请检查是否含有私有名称。",
    ),
  );
}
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
  versions[i]++;
  issues[i] = result.error || null;
  if (!result.error) inputs[i] = result;
  render();
}
async function loadFile(i, files) {
  const token = ++versions[i];
  issues[i] = "loading";
  render();
  const result = await readFile(files);
  if (token === versions[i]) replaceInput(i, result);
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
};
avatar($("logo"), 1);
avatar($("boss"), 8);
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
  render();
};
$("clear").onclick = () => {
  inputs.fill(null);
  issues.fill(null);
  versions[0]++;
  versions[1]++;
  render();
};
$("swap").onclick = () => {
  if (issues.some(Boolean)) return;
  inputs.reverse();
  render();
};
$("save").onclick = () => {
  const changes = comparison();
  if (!changes) return;
  const lines = [$("summary").textContent, $("warning").textContent];
  for (const [k, label] of Object.entries(names())) {
    lines.push("", label + " " + changes[k].length);
    for (const [field, name] of changes[k])
      lines.push(field + " · " + JSON.stringify(name));
  }
  const link = document.createElement("a");
  link.download = "pixel-crew-changes.txt";
  link.href = URL.createObjectURL(
    new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
  );
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
render();
