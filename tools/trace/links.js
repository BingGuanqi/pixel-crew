// A URL is a public copy of every interval, never of a source log.
// Keep it out of the address bar and clipboard until the reader chooses to share.
function replayLinks() {
  const base = "https://bingguanqi.github.io/pixel-crew/tools.html#";
  const maxLength = 1800;
  const lang = () => (en ? "en" : "zh");
  let shared,
    invalid = false,
    generation = 0;

  function payload(trace) {
    return (
      [
        trace.skipped,
        ...trace.spans.map(({ g, a, b }) => [g, a, b].join("-")),
      ].join(".") + ".end"
    );
  }
  function decode(raw) {
    if (
      base.length + 6 + raw.length > maxLength ||
      !/^\d{1,8}(?:\.[0-4]-\d{1,15}-\d{1,15})+\.end$/.test(raw)
    )
      return null;
    const [skipped, ...parts] = raw.slice(0, -4).split(".");
    const spans = parts.map((part) => {
      const [g, a, b] = part.split("-").map(Number);
      return { g, a, b };
    });
    // Apply the same ordering, zero origin and interval checks as SVG imports.
    const metadata = encodeReplay({ skipped: Number(skipped), spans });
    const trace = parseReplay("<svg >" + metadata + "</svg>");
    return !trace.error && payload(trace) === raw ? trace : null;
  }
  function clearPreview() {
    generation++;
    el("linkBox").open = false;
    el("linkOutput").hidden = true;
    el("linkText").value = "";
    set("linkRows", "");
    set("linkStatus", "");
  }
  const kit = readmeKit((trace) => {
    const url = base + lang() + "/v1/" + payload(trace);
    return url.length <= maxLength ? url : "";
  });
  function reset(next) {
    kit.close();
    clearPreview();
    if (shared !== next) shared = null;
    invalid = false;
  }
  function address() {
    // Imported files are never put in history. Drop stale timing fragments
    // after replacing or clearing a recording, including on language changes.
    const path = shared
      ? "/v1/" + payload(shared)
      : data === exampleData
        ? ""
        : "/open";
    const hash = "#" + lang() + path;
    if (location.hash !== hash) history.replaceState(null, "", hash);
  }
  function preview() {
    if (!data || !el("linkBox").open || loading || issue) return;
    const url = base + lang() + "/v1/" + payload(data);
    const valid = url.length <= maxLength;
    el("linkOutput").hidden = !valid;
    el("linkText").value = valid ? url : "";
    set(
      "linkNotice",
      valid
        ? t(
            "链接公开全部工位的分类和相对起止毫秒数，含隐藏的工位。链接可能留在浏览历史里。请先核对下表，确认可以分享。",
            "Anyone with the link can see every desk, even filtered ones. It can stay in browser history. Check the groups and relative start and end times below before sharing.",
          )
        : t(
            "这份记录超过 1,800 字符的链接上限。下方「生成 GitHub README 配图」可导出完整的可回放 SVG。",
            "This recording exceeds the 1,800-character link limit. Export a complete Replay SVG under the README graphic option below.",
          ),
    );
    if (valid)
      set(
        "linkRows",
        t("排除记录数 ", "Excluded records ") +
          data.skipped +
          "\n" +
          data.spans
            .map(({ g, a, b }) => names()[g] + "   " + a + " → " + b + " ms")
            .join("\n"),
      );
  }
  function renderLinks() {
    generation++;
    const langPath = "#" + lang();
    const desktop = document.documentElement.hasAttribute("data-desktop");
    el("officeHome").href = (desktop ? "review.html" : "./") + langPath;
    el("offline").hidden = desktop;
    set("officeHome", t("像素办公室", "Pixel office"));
    el("local").hidden = true;
    set("offline", t("下载离线版 ↓", "Download offline ↓"));
    set(
      "localHint",
      t(
        "只在浏览器内读取，不上传文件。",
        "Files are read in this browser and never uploaded.",
      ),
    );
    if (data === exampleData)
      set("open", t("打开我的 JSONL 或 SVG", "Open my JSONL or SVG"));
    if (shared) {
      set(
        "title",
        t("来自链接的回放", "Shared replay") +
          " · " +
          data.spans.length +
          t(" 次调用", " calls"),
      );
      set(
        "hint",
        t(
          "来源未经验证。点击工位筛选，数字是等待数 / 总数。",
          "Source unverified. Pick a desk to filter. Desks show pending / total.",
        ),
      );
    }
    if (invalid && !issue)
      set(
        "status",
        t(
          "回放链接不完整或格式不正确，请向分享者索取完整链接。",
          "Invalid or incomplete replay link. Ask for the full link.",
        ),
      );
    if (!invalid && !changing) address();
    set("linkLabel", t("检查并分享回放链接", "Review & share a replay link"));
    set("copyLink", t("复制链接", "Copy link"));
    set("copyMD", t("复制 Markdown", "Copy Markdown"));
    el("linkText").setAttribute("aria-label", t("回放链接", "Replay link"));
    el("linkBox").hidden = !data || !!issue || !!loading;
    el("makeKit").hidden = el("linkBox").hidden;
    set("makeKit", t("制作 README 动画", "Make a README animation"));
    if (el("linkBox").hidden) {
      kit.close();
      clearPreview();
    }
    set("linkStatus", "");
    preview();
  }
  async function copy(markdown) {
    if (!el("linkBox").open) return;
    if (!data || el("linkOutput").hidden) return;
    const canonical = base + lang() + "/v1/" + payload(data);
    const value = markdown
      ? "[" + t("回放工具调用", "Replay tool calls") + "](" + canonical + ")"
      : canonical;
    const id = ++generation;
    try {
      await navigator.clipboard.writeText(value);
      if (id === generation) set("linkStatus", t("已复制", "Copied"));
    } catch {
      if (id !== generation) return;
      el("linkText").value = value;
      el("linkText").select();
      set("linkStatus", t("已选中，请手动复制。", "Selected. Copy manually."));
    }
  }
  el("copyLink").onclick = () => copy(false);
  el("copyMD").onclick = () => copy(true);
  el("linkBox").ontoggle = () =>
    el("linkBox").open ? preview() : clearPreview();

  let changing = false;
  function start() {
    const hash = location.hash;
    const locale = hash.match(/^#(en|zh)(?:\/|$)/)?.[1];
    if (locale) en = locale === "en";
    const path = hash.slice(3);
    if (!hash || (locale && !path)) return replace(exampleData);
    if (locale && path === "/open") return render();
    if (locale && path === "/readme") {
      replace(exampleData);
      return kit.show();
    }
    if (locale && path.startsWith("/v1/")) {
      shared = decode(path.slice(4));
      if (shared) return replace(shared);
    }
    invalid = true;
    render();
  }
  window.addEventListener("hashchange", () => {
    stopRead();
    shared = null;
    changing = true;
    replace(null);
    changing = false;
    start();
  });
  return { start, reset, render: renderLinks };
}
