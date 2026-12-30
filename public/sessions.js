// This file is bundled with the offline parser and pixel art by sessionsPage.
(() => {
  const $ = (id) => document.getElementById(id);
  let zh =
    location.hash === "#zh" ||
    (location.hash !== "#en" && navigator.language.startsWith("zh"));
  const t = (en, cn) => (zh ? cn : en);
  const letters = "ABCD";
  const labels = () =>
    zh
      ? ["终端", "读取", "编辑", "搜索", "其他"]
      : ["Shell", "Read", "Edit", "Search", "Other"];
  const canFollow = typeof window.showOpenFilePicker === "function";
  const canDrop =
    typeof window.DataTransferItem?.prototype.getAsFileSystemHandle ===
    "function";
  const slots = Array(4).fill(null);
  const total = (a) => a.reduce((sum, n) => sum + n, 0);
  const pairs = (s) => s?.data?.replay?.spans.length || 0;
  const waiting = (s) => (s?.data ? total(s.data.waiting) : 0);
  const sourceName = (s) =>
    ["JSONL", "Codex CLI", "Claude Code"][s.data?.source || 0];
  const duration = (ms) =>
    ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(2) + " s";
  let selected = 0,
    epoch = 0,
    adding = false,
    start = 0;
  const translated = Array.from(
    document.querySelectorAll("[data-zh]"),
    (el) => [el, el.textContent],
  );
  function language() {
    document.documentElement.lang = t("en", "zh-CN");
    for (const [el, en] of translated) el.textContent = t(en, el.dataset.zh);
    document.title = "Pixel Crew · " + document.querySelector("h1").textContent;
    $("language").textContent = t("中文", "English");

    if (
      document.documentElement.hasAttribute("data-hosted") &&
      /^https?:$/.test(location.protocol)
    ) {
      $("home").href = "./" + t("#en", "#zh");
      $("home").title = t(
        "Open the recorded job in a new tab",
        "在新标签页查看工单实录",
      );
    }
    $("save").hidden = location.protocol === "file:";
    $("save").href = location.pathname;
    $("follow").hidden = !canFollow;
    $("open").classList.toggle("primary", !canFollow);
    $("dropHint").textContent = canDrop
      ? t(
          "Drop .jsonl files here to follow them · Read only",
          "拖入 .jsonl 文件即可跟随 · 只读",
        )
      : t(
          "Open or drop .jsonl snapshots · Read once",
          "选择或拖入 .jsonl 快照 · 仅读取一次",
        );
  }
  $("language").onclick = () => {
    zh = !zh;
    $("note").textContent = "";
    language();
    render();
  };
  language();
  avatar($("logo"), 1);
  skyline($("sky"));

  const photo = sessionPhoto($, t);
  $("photo").onclick = () => {
    // Copy only the counters. A later poll must never change the preview.
    const rows = slots.flatMap((s, index) =>
      pairs(s) || waiting(s)
        ? [{ index, paired: pairs(s), waiting: waiting(s) }]
        : [],
    );
    photo.open(rows, selected);
  };
  const failure = () => ({
    size: t("File exceeds 32 MiB.", "文件超过 32 MiB。"),
    many: t("Over 2,000 tool requests.", "工具请求超过 2,000 次。"),
    mixed: t("Multiple sessions in one log.", "同一文件中有多个会话。"),
    duplicate: t("Duplicate request ID.", "有重复请求编号。"),
    invalid: t("Invalid JSONL or UTF-8.", "JSONL 或 UTF-8 格式异常。"),
    read: t(
      "Cannot read this file. Remove it and select again.",
      "无法读取，请移除后重新选择。",
    ),
    short: t(
      "File shrank. Remove and reopen to start over.",
      "文件变短，请移除后重新选取。",
    ),
  });
  function mode(s) {
    if (s.error) return t("Read error", "读取异常");
    if (!s.data) return t("Reading…", "正在读取…");
    if (s.handle)
      return document.hidden ? t("Paused", "已暂停") : t("Following", "跟随中");
    return s.stopped ? t("Frozen", "已停止") : t("Snapshot", "快照");
  }
  function details(s) {
    const panel = $("detail"),
      focus = document.activeElement?.id;
    if (!s) {
      panel.innerHTML =
        '<div class="flag">LOCAL　·　JSONL</div><h2 id="title">' +
        t("Bring your own sessions", "接入你自己的会话") +
        "</h2><p>" +
        t(
          "Choose up to four local files. Pick a desk to inspect its latest results. File names and contents stay off screen.",
          "选择最多四份本地日志，点工位查看最近的工具回执。页面隐藏文件名和日志原文。",
        ) +
        '</p><h3 class="step">Codex CLI</h3><code>~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl</code><h3>Claude Code</h3><code>~/.claude/projects/&lt;project&gt;/*.jsonl</code><p>' +
        (canFollow
          ? t(
              "Follow checks for changes while this tab is visible. Snapshots read once.",
              "跟随模式在本页可见时检查更新。快照只读取一次。",
            )
          : t(
              "Use snapshots in this browser. Try desktop Chrome or Edge for automatic updates.",
              "此浏览器可打开快照。要自动更新，可使用桌面版 Chrome 或 Edge。",
            )) +
        "</p>";
      return;
    }
    let html =
      '<div class="flag">' +
      t("DESK ", "工位 ") +
      letters[selected] +
      "　/　" +
      mode(s) +
      '</div><h2 id="title">' +
      sourceName(s) +
      "</h2>";
    if (s.error) html += "<p>" + failure()[s.error] + "</p>";
    if (s.data) {
      const { replay, waiting: counts, partial, skipped } = s.data;
      const spans = replay?.spans || [];
      if (!s.data.source)
        html +=
          "<p>" +
          t("No supported tool events yet.", "尚未读到支持的工具事件。") +
          "</p>";
      if (partial)
        html +=
          "<p>" +
          t(
            "Last line incomplete or invalid. Excluded.",
            "末行不完整或无效，已排除。",
          ) +
          "</p>";
      if (skipped)
        html +=
          "<p>" + t("Skipped records · ", "跳过记录 · ") + skipped + "</p>";
      html +=
        '<div class="step"><div class="line"><h3>' +
        t("Tool", "工具") +
        "</h3>" +
        t("Paired / unanswered", "已配对 / 未见结果") +
        "</div>";
      const done = labels().map(
        (_, i) => spans.filter((x) => x.g === i).length,
      );
      const max = Math.max(1, ...done.map((n, i) => n + counts[i]));
      labels().forEach((label, i) => {
        html +=
          '<div class="line">' +
          label +
          '<span class="bar"><i style="width:' +
          (100 * done[i]) / max +
          '%"></i><i style="width:' +
          (100 * counts[i]) / max +
          '%"></i></span><b>' +
          done[i] +
          " / " +
          counts[i] +
          "</b></div>";
      });
      html += "</div>";
      if (replay) {
        html +=
          '<div class="step"><h3>' +
          t("Latest results · round trip", "最近回执 · 请求耗时") +
          "</h3>";
        for (const { g, a, b } of [...spans]
          .sort((x, y) => y.b - x.b)
          .slice(0, 3)) {
          html +=
            '<div class="line">' +
            labels()[g] +
            "<b>" +
            duration(b - a) +
            "</b></div>";
        }
        html +=
          "</div><p>" +
          t("Peak parallel pairs ", "配对峰值并发 ") +
          replay.peak +
          t(" · Overlap ", " · 重叠 ") +
          duration(replay.overlap) +
          "</p>";
      }
    }
    panel.innerHTML =
      html +
      '<div class="tools">' +
      (s.handle && s.data
        ? '<button id="stop">' + t("Stop following", "停止跟随") + "</button>"
        : "") +
      '<button id="remove">' +
      t("Remove desk", "移除工位") +
      "</button></div>";
    if ($("stop"))
      $("stop").onclick = () => {
        release(s);
        s.stopped = true;
        render();
        $("remove").focus({ preventScroll: true });
      };
    $("remove").onclick = () => {
      const i = selected;
      release(s);
      slots[i] = null;
      selected = Math.max(0, slots.findIndex(Boolean));
      render();
      seats[i].focus({ preventScroll: true });
    };
    if (["stop", "remove"].includes(focus))
      ($(focus) || $("remove")).focus({ preventScroll: true });
  }
  const seats = slots.map((_, i) => {
    const button = document.createElement("button");
    button.className = "seat";
    $("seats").append(button);
    button.onclick = () => {
      if (!slots[i]) {
        start = i;
        (canFollow ? $("follow") : $("open")).click();
        return;
      }
      selected = i;
      render();
      if (matchMedia("(max-width:890px)").matches) $("detail").focus();
    };
    return button;
  });
  function render() {
    $("photo").hidden = !slots.some((s) => pairs(s) || waiting(s));
    $("used").textContent = slots.filter(Boolean).length + "/4";
    $("paired").textContent = total(slots.map(pairs));
    $("waiting").textContent = total(slots.map(waiting));
    $("clear").disabled = !slots.some(Boolean) && !adding;
    $("follow").disabled = $("open").disabled = slots.every(Boolean) || adding;
    seats.forEach((button, i) => {
      const s = slots[i],
        n = waiting(s);
      button.classList.toggle("empty", !s);
      button.setAttribute("aria-pressed", String(Boolean(s) && i === selected));
      button.disabled = !s && adding;
      button.innerHTML =
        "<strong>" +
        t("DESK ", "工位 ") +
        letters[i] +
        "</strong>" +
        (s
          ? '<canvas width="64" height="64" aria-hidden="true"></canvas><span>' +
            sourceName(s) +
            "</span><small>" +
            mode(s) +
            '</small><em class="' +
            (s.error || n ? "warn" : "") +
            '">' +
            (s.error
              ? t("Check file", "请检查文件")
              : n
                ? n + t(" unanswered", " 未见结果")
                : pairs(s) + t(" paired", " 已配对")) +
            "</em>"
          : '<span class="plus">+</span><small>' +
            t("Add log", "接入日志") +
            "</small>");
      if (s) deskSprite(button.querySelector("canvas"), [1, 2, 3, 5][i], n > 0);
    });
    details(slots[selected]);
  }
  function release(s) {
    s.controller.abort();
    clearTimeout(s.timer);
    s.handle = null;
  }
  async function read(s, file) {
    const { signal } = s.controller;
    if (signal.aborted || s.busy || (!file && document.hidden)) return;
    s.busy = true;
    try {
      file ||= await s.handle.getFile();
      if (signal.aborted) return;
      if (file.size > maxBytes) throw "size";
      if (file.size < s.size) throw "short";
      if (s.size === file.size && s.modified === file.lastModified) return;
      let data;
      try {
        const bytes = await file.arrayBuffer();
        if (signal.aborted) return;
        const decoder = new TextDecoder("utf-8", { fatal: true });
        const raw = decoder.decode(bytes, { stream: true });
        data = await parseLog(raw, signal, true);
        if (signal.aborted) return;
        try {
          decoder.decode();
        } catch {
          data.partial = true;
        }
      } catch (err) {
        throw err instanceof TypeError ? "invalid" : err;
      }
      if (data.error) throw data.error;
      s.data = data;
      s.size = file.size;
      s.modified = file.lastModified;
      s.retried = false;
      render();
    } catch (err) {
      if (signal.aborted) return;
      if (s.handle && err?.name === "NotReadableError" && !s.retried) {
        s.retried = true;
        return;
      }
      s.error =
        typeof err === "string" && Object.hasOwn(failure(), err) ? err : "read";
      s.data = null;
      release(s);
      render();
    } finally {
      s.busy = false;
      if (s.handle && !document.hidden)
        s.timer = setTimeout(() => read(s), 2000);
    }
  }
  document.addEventListener("visibilitychange", () => {
    for (const s of slots)
      if (s?.handle) {
        clearTimeout(s.timer);
        if (!document.hidden) read(s);
      }
    render();
  });
  function clear() {
    photo.close();
    epoch++;
    for (const s of slots) if (s) release(s);
    slots.fill(null);
    selected = 0;
    start = 0;
    adding = false;
    $("files").value = "";
    $("note").textContent = "";
    render();
  }
  $("clear").onclick = clear;
  window.addEventListener("pagehide", clear);

  async function add(load, live) {
    if (adding) return;
    adding = true;
    const token = epoch;
    $("note").textContent = "";
    render();
    try {
      const files = await load();
      if (token !== epoch || !files.length) return;
      if (files.length > slots.filter((x) => !x).length) {
        $("note").textContent = t(
          "Not enough desks. Remove a desk or select fewer logs.",
          "空位不足，请移除工位或减少所选文件。",
        );
        return;
      }
      const seen = slots.flatMap((s) => (s?.handle ? [s.handle] : []));
      for (const f of files) {
        if (token !== epoch) return;
        if (
          !f ||
          f.kind === "directory" ||
          !f.name.toLowerCase().endsWith(".jsonl")
        ) {
          $("note").textContent = t(
            "Choose individual .jsonl files only.",
            "仅支持单独选择 .jsonl 文件。",
          );
          return;
        }
        if (live) {
          for (const h of seen)
            if (await h.isSameEntry(f)) {
              if (token === epoch)
                $("note").textContent = t(
                  "Already following this file. No desks added.",
                  "存在重复跟随的文件，未新增工位。",
                );
              return;
            }
          seen.push(f);
        }
      }
      if (token !== epoch) return;
      let first = true;
      for (const f of files) {
        const i = slots[start] ? slots.indexOf(null) : start;
        const s = {
          controller: new AbortController(),
          handle: live ? f : null,
        };
        slots[i] = s;
        if (first) selected = i;
        first = false;
        read(s, live ? null : f);
      }
    } catch (err) {
      if (token === epoch && err?.name !== "AbortError")
        $("note").textContent = t(
          "Cannot open selection. Try snapshots.",
          "无法打开所选文件，请尝试快照。",
        );
    } finally {
      if (token === epoch) {
        adding = false;
        start = 0;
        render();
      }
    }
  }
  $("follow").onclick = () =>
    add(
      () =>
        window.showOpenFilePicker({
          multiple: true,
          types: [
            {
              description: "JSONL",
              accept: { "application/json": [".jsonl"] },
            },
          ],
        }),
      true,
    );
  $("open").onclick = () => $("files").click();
  $("files").oncancel = () => {
    start = 0;
  };
  $("files").onchange = () => {
    const files = Array.from($("files").files);
    $("files").value = "";
    add(() => files, false);
  };
  for (const type of ["dragover", "drop"])
    window.addEventListener(type, (e) => e.preventDefault());
  $("floor").ondragover = () => $("floor").classList.add("over");
  $("floor").ondragleave = () => $("floor").classList.remove("over");
  $("floor").ondrop = (e) => {
    $("floor").classList.remove("over");
    const items = Array.from(e.dataTransfer.items).filter(
      (i) => i.kind === "file",
    );
    add(
      () =>
        canDrop
          ? Promise.all(items.map((i) => i.getAsFileSystemHandle()))
          : items.map((i) => i.getAsFile()),
      canDrop,
    );
  };
  render();
})();
