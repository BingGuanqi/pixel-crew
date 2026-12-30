// A shared link is an invitation to query one public result. Re-parse
// identifiers instead of forwarding an arbitrary pasted URL or its suffix.
function sharedTarget(hash) {
  if (!/^#(en|zh)\//.test(hash)) return null;
  const path = hash.slice(4);
  const target = runTarget("https://github.com/" + path);
  return target && (target.attempt || target.job) && target.path === path
    ? target
    : null;
}

function showSharedTarget(target) {
  const panel = $("sharedTarget");
  panel.hidden = !target;
  if (!target) return;
  const label = target.job
    ? tr("Job ", "作业 ") + target.job
    : tr("Attempt ", "第 ") + target.attempt + tr("", " 次");
  $("destination").textContent = target.repo;
  $("destination").href = "https://github.com/" + target.path;
  $("identity").replaceChildren(
    make("span", "", tr("Run ", "运行 ") + target.run),
    make("span", "", label),
  );
  $("explanation").textContent = tr(
    "Check the jobs and timing for this run. Pixel Crew reads public data from GitHub only when you click Check.",
    "核对任务明细和并行耗时。点「查询」后才会从 GitHub 读取公开数据。",
  );
}

// Keep this separate from the anonymous Markdown export. Even a link
// with no job titles or logs still identifies the repository.
function boardLink(path) {
  const link = new URL(location.href);
  link.search = "";
  link.hash = (zh ? "zh/" : "en/") + path;
  return sharedTarget(link.hash) ? link : null;
}

function sharePanel(link) {
  const target = sharedTarget(link.hash);
  const panel = make("details", "sharePanel");
  const title = make(
    "summary",
    "",
    target.job
      ? tr("Share this job", "分享此作业")
      : tr("Share attempt ", "分享第 ") + target.attempt + tr("", " 次运行"),
  );
  const note = make(
    "p",
    "",
    tr(
      "Includes the repository and IDs. The recipient clicks Check to fetch current results. Comparing a retry doesn’t change this link.",
      "链接包含仓库名和编号。接收方点「查询」后读取最新数据。对比重跑时仍指向当前批次。",
    ),
  );
  const field = make("textarea");
  field.readOnly = true;
  field.rows = 3;
  field.setAttribute("aria-label", tr("Board link", "看板链接"));
  const copy = make("button");
  const format = make("button");
  const feedback = make("span");
  feedback.setAttribute("role", "status");
  const text =
    tr("Inspect on Pixel Crew", "在 Pixel Crew 查看") +
    " · " +
    (target.job
      ? tr("Job ", "作业 ") + target.job
      : tr("Run ", "运行 ") +
        target.run +
        " · " +
        tr("Attempt ", "第 ") +
        target.attempt +
        tr("", " 次"));
  const markdown = "[" + text + "](" + link.href + ")";
  let plain = true;
  function preview() {
    field.value = plain ? link.href : markdown;
    fit();
    format.textContent = plain
      ? tr("Preview Markdown", "预览 Markdown")
      : tr("Preview URL", "预览网址");
    copy.textContent = plain
      ? tr("Copy link", "复制链接")
      : tr("Copy Markdown", "复制 Markdown");
    feedback.textContent = "";
  }
  function fit() {
    if (!panel.open) return;
    fitField(field);
  }
  panel.ontoggle = fit;
  preview();
  format.onclick = () => {
    plain = !plain;
    preview();
  };
  copyOnClick(copy, field, feedback);
  panel.append(title, note, field, copy, format, feedback);
  return panel;
}

function fitField(field) {
  field.style.height = "auto";
  field.style.height = field.scrollHeight + 3 + "px";
}

function copyOnClick(copy, field, feedback) {
  copy.onclick = async () => {
    const value = field.value;
    try {
      await navigator.clipboard.writeText(value);
      if (field.value === value) feedback.textContent = tr("Copied", "已复制");
    } catch {
      if (!field.isConnected || field.value !== value) return;
      field.select();
      feedback.textContent = tr(
        "Selected · copy manually",
        "已选中，请手动复制",
      );
    }
  };
}
