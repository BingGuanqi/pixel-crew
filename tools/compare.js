"use strict";
const $ = (id) => document.getElementById(id);
const slots = Array.from(document.querySelectorAll(".slot"));
let zh = navigator.language.toLowerCase().startsWith("zh");
const text = (en, cn) => (zh ? cn : en);
const versions = [0, 0];
const inputs = [null, null];
const names = () => ({
  added: text("Added", "新增"),
  changed: text("Changed", "修改"),
  removed: text("Removed", "移除"),
});
const comparison = () =>
  inputs.every((f) => f?.fields)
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
    "Choose two package.json files. See which scripts and direct dependencies were added, changed or removed.",
    "选择两份 package.json，查看脚本、运行依赖和开发依赖的新增、修改和移除情况。",
  );
  $("privacy").textContent = text(
    "Local only · No uploads, saved inputs or project script execution",
    "仅本机对比 · 不上传、不保存输入文件、不执行项目脚本",
  );
  $("swap").textContent = text("Swap files ⇄", "交换文件 ⇄");
  $("clear").textContent = text("Clear", "清空");
  $("save").textContent = text("Download report", "下载报告");
  slots.forEach((slot, i) => {
    const f = inputs[i],
      title = i ? text("New version", "新版本") : text("Baseline", "基准版本");
    slot.querySelector("h2 span").textContent = title;
    slot.querySelector("input").setAttribute("aria-label", title);
    slot.querySelector(".pick").textContent = f?.fields
      ? text("Replace file", "更换文件")
      : text("Choose file", "选择文件");
    slot.classList.toggle("ready", !!f?.fields);
    slot.classList.toggle("error", !!f?.error);
    slot.querySelector("p").textContent = !f
      ? text("Drop a JSON file here · up to 1 MB", "拖入 JSON 文件 · 最大 1 MB")
      : f.loading
        ? text("Reading…", "正在读取…")
        : f.error === "size"
          ? text("Choose a file up to 1 MB.", "请选择不超过 1 MB 的文件。")
          : f.error
            ? text(
                "Select one valid package.json file.",
                "请选择一份有效的 package.json 文件。",
              )
            : [
                f.name || text("Unnamed project", "未命名项目"),
                f.version,
                f.filename,
              ]
                .filter(Boolean)
                .join(" · ");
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
async function loadFile(i, files) {
  const token = ++versions[i];
  inputs[i] = { loading: true };
  render();
  let next;
  try {
    if (files.length !== 1) throw Error();
    const file = files[0];
    if (file.size > 1000000) next = { error: "size" };
    else {
      const pkg = JSON.parse(await file.text());
      if (
        !pkg ||
        !["name", "scripts", "dependencies", "devDependencies", "version"].some(
          (k) => Object.hasOwn(pkg, k),
        ) ||
        [pkg.name, pkg.version].some(
          (x) => x !== undefined && typeof x !== "string",
        )
      )
        throw Error();
      next = {
        fields: declarations(pkg),
        name: pkg.name,
        version: pkg.version,
        filename: file.name,
      };
    }
  } catch {
    next = { error: "invalid" };
  }
  if (token !== versions[i]) return;
  inputs[i] = next;
  render();
}
avatar($("logo"), 1);
avatar($("boss"), 8);
slots.forEach((slot, i) => {
  avatar(slot.querySelector("canvas"), i ? 5 : 2);
  const file = slot.querySelector("input");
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
  versions[0]++;
  versions[1]++;
  render();
};
$("swap").onclick = () => {
  if (inputs.some((f) => f?.loading)) return;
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
