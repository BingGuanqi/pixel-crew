// Pages only. Build every file from the same parsed timing rows, never from
// imported SVG markup, filenames or the current desk filter.
function readmeKit(replayURL) {
  const dialog = el("kit");
  const stillFile = "pixel-crew-motion-still.svg";
  let kit = null,
    previewURL = "",
    revision = 0;
  function close() {
    revision++;
    if (dialog.open) dialog.close();
    if (previewURL) URL.revokeObjectURL(previewURL);
    previewURL = "";
    el("kitImage").removeAttribute("src");
    el("kitImage").alt = "";
    el("kitMarkdown").value = "";
    el("kitInspect").open = false;
    el("kitLink").checked = false;
    set("kitRows", "");
    set("kitOrigin", "");
    set("kitStatus", "");
    kit = null;
  }

  function draw() {
    if (previewURL) URL.revokeObjectURL(previewURL);
    const still = kit.stillView;
    const source = still ? kit.still : kit.svg;
    previewURL = URL.createObjectURL(
      new Blob([source], { type: "image/svg+xml" }),
    );
    el("kitImage").src = previewURL;
    el("kitImage").alt = kit.alt;
    set("kitCaption", still ? stillFile : motionFile);
    set(
      "kitView",
      still ? t("预览动画", "Show animation") : t("预览静态图", "Show still"),
    );
  }

  function markdown() {
    revision++;
    set("kitStatus", "");
    const picture =
      '<picture><source media="(prefers-reduced-motion: reduce)" srcset="' +
      stillFile +
      '"><img src="' +
      motionFile +
      '" alt="' +
      kit.alt +
      '"></picture>';
    const link = el("kitLink").checked && kit.url;
    const graphic = link ? "[" + picture + "](" + link + ")" : picture;
    const caption = link
      ? t("点图回放所有工具请求。", "Click to replay the tool requests.")
      : t("把[原图](", "Open the [original SVG](") +
        motionFile +
        t(")载入[工具回放](", ") in [Tool Replay](") +
        "https://bingguanqi.github.io/pixel-crew/tools.html#" +
        (en ? "en" : "zh") +
        "/open)" +
        t("。", ".");
    const info = t(
      "时间包含等待和记录延迟。",
      "Times include waiting and logging delays.",
    );
    kit.markdown =
      graphic +
      "\n\n" +
      caption +
      " " +
      info +
      " · [Pixel Crew](https://github.com/BingGuanqi/pixel-crew)\n";
    el("kitMarkdown").value = kit.markdown;
  }

  function show() {
    if (!data || issue || loading) return;
    pause();
    paint();
    close();
    const image = motionCard(data, deskArt(faces), en);
    kit = {
      ...image,
      still: image.svg.replace(/<style>[^]*?<\/style>/, ""),
      stillView: matchMedia("(prefers-reduced-motion: reduce)").matches,
      url: replayURL(data),
    };
    set("kitTitle", t("GitHub README 动画", "GitHub README animation"));
    el("kitClose").setAttribute("aria-label", t("关闭", "Close"));
    set(
      "kitOrigin",
      data === exampleData
        ? t("公开测试实录 · 7 次调用", "Public test recording · 7 calls")
        : el("title").textContent,
    );
    set("kitOpen", t("选择 JSONL 或 SVG", "Choose JSONL or SVG"));
    const checkbox = el("kitLink");
    checkbox.disabled = !kit.url;
    checkbox.checked = !!kit.url && data === exampleData;
    set(
      "kitLabel",
      kit.url
        ? t(
            "让读者点图打开同一段回放",
            "Let readers click the image to replay this session",
          )
        : t(
            "链接超过 1,800 字符，改用原图回放",
            "Link over 1,800 characters. Replay from the original SVG instead.",
          ),
    );
    set(
      "kitNote",
      t(
        "两张图和可选链接都包含全部工位的工具分类、相对时间和排除数，含筛选隐藏的工位。链接可能留在浏览历史里。请先检查，再分享。",
        "Both images and the optional link expose all groups, relative times and the excluded count, even for hidden desks. Links can stay in browser history. Review before sharing.",
      ),
    );
    set(
      "kitReview",
      t("检查全部数据和 Markdown", "Inspect all data and Markdown"),
    );
    set("kitCode", t("嵌入代码", "Embed code"));
    set(
      "kitRows",
      t("排除记录数 ", "Excluded records ") +
        data.skipped +
        "\n" +
        data.spans
          .map(({ g, a, b }) => names()[g] + "   " + a + " → " + b + " ms")
          .join("\n"),
    );
    set("kitSave", t("下载 README ZIP", "Download README ZIP"));
    set("kitCopy", t("复制 Markdown", "Copy Markdown"));
    set(
      "kitHow",
      t(
        "解压后，将两张 SVG 放到 README 旁，粘贴 embed.md 的内容。减少动态效果时显示静态图。不会自动发布。",
        "Place both SVGs beside your README and paste the contents of embed.md. Readers who prefer reduced motion see the still. Nothing is posted.",
      ),
    );
    draw();
    markdown();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  el("kitView").onclick = () => {
    kit.stillView = !kit.stillView;
    draw();
  };
  el("kitLink").onchange = markdown;
  el("kitSave").onclick = () => {
    if (!kit) return;
    const archive = zipTextFiles([
      [motionFile, kit.svg],
      [stillFile, kit.still],
      ["embed.md", kit.markdown],
    ]);
    const a = document.createElement("a");
    const url = URL.createObjectURL(archive);
    a.href = url;
    a.download = "pixel-crew-motion.zip";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  el("kitCopy").onclick = async () => {
    const id = revision;
    try {
      await navigator.clipboard.writeText(kit.markdown);
      if (id === revision) set("kitStatus", t("已复制", "Copied"));
    } catch {
      if (id !== revision) return;
      el("kitInspect").open = true;
      el("kitMarkdown").select();
      set("kitStatus", t("已选中，请手动复制。", "Selected. Copy manually."));
    }
  };
  el("makeKit").onclick = show;
  el("kitClose").onclick = close;
  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  el("kitOpen").onclick = () => el("kitFile").click();
  el("kitFile").onchange = async () => {
    const files = [...el("kitFile").files];
    el("kitFile").value = "";
    if (files.length && (await read(files))) show();
  };
  return { show, close };
}
