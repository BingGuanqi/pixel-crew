// The photo renderer only receives desk indices and two counts per desk.
// Draw new pixels from bundled art, never a screenshot of the page.
function drawPhoto(canvas, rows, t) {
  const ctx = canvas.getContext("2d");
  const width = 1200;
  canvas.width = width;
  canvas.height = 584;
  ctx.imageSmoothingEnabled = false;
  const fill = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const label = (
    text,
    x,
    y,
    size,
    color,
    align = "center",
    maxWidth = width,
  ) => {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = "bold " + size + "px system-ui, sans-serif";
    ctx.fillText(text, x, y, maxWidth);
  };
  const paper = "#fff7eb",
    mint = "#83f5d0";
  const room = document.createElement("canvas");
  room.width = 256;
  room.height = 84;
  skyline(room);
  fill("#1c1935", 0, 0, width, 584);
  ctx.drawImage(room, 0, 86, width, 292);
  fill("#44315a", 0, 378, width, 30);
  fill("#ffba8a", 0, 378, width, 8);
  fill("#c16e82", 0, 386, width, 10);
  const logo = document.createElement("canvas");
  avatar(logo, 1);
  ctx.drawImage(logo, 22, 12, 67, 61);
  label("Pixel Crew", 98, 56, 36, paper, "left", 190);
  label(t("Session snapshot", "会话合照"), 304, 54, 27, "#cec6ef", "left");
  const sum = (key) => rows.reduce((s, row) => s + row[key], 0);
  const paired = t("paired", "已配对"),
    missing = t("unanswered", "未见结果");
  const totals =
    sum("paired") + " " + paired + "    /    " + sum("waiting") + " " + missing;
  label(totals, 1164, 54, 27, mint, "right", 575);
  const step = Math.min(408, width / rows.length);
  const descriptions = [];
  rows.forEach(({ index, paired: done, waiting }, i) => {
    const x = 600 + (i - (rows.length - 1) / 2) * step;
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    deskSprite(sprite, [1, 2, 3, 5][index], waiting > 0);
    ctx.drawImage(sprite, x - 128, 128, 256, 256);
    const name = t("Desk ", "工位 ") + "ABCD"[index];
    const color = ["#89f1c9", "#ffbe8c", "#ffaddb", "#d3b4ff"][index];
    const w = step - 24;
    fill("#342e53", x - w / 2, 428, w, 104);
    fill(color, x - w / 2, 428, w, 5);
    label(name, x, 471, 29, color);
    label(
      done + " " + paired + " · " + waiting + " " + missing,
      x,
      511,
      done > 999 || waiting > 999 ? 18 : 21,
      paper,
      "center",
      w - 18,
    );
    descriptions.push(
      name + " · " + done + " " + paired + " · " + waiting + " " + missing,
    );
  });
  label(
    t(
      "Pairs include failures. Tools without a result may have stopped.",
      "配对包含失败结果。未见结果的工具可能已停止。",
    ),
    600,
    567,
    21,
    "#c8c3dd",
  );
  return "Pixel Crew · " + descriptions.join(" / ");
}

function sessionPhoto($, t) {
  const dialog = $("photoDialog");
  let frozen = [],
    version = 0;
  function reset() {
    version++;
    frozen = [];
    $("photoChoices").replaceChildren();
    $("photoMarkdown").value = "";
    $("photoStatus").textContent = "";
    $("photoPreview").width = 0;
    $("photoPreview").removeAttribute("aria-label");
  }
  function close() {
    if (dialog.open) dialog.close();
    reset();
  }
  function update() {
    version++;
    $("photoStatus").textContent = "";
    const rows = frozen.filter(
      (_, i) => $("photoChoices").children[i].querySelector("input").checked,
    );
    const empty = !rows.length;
    $("photoPreview").hidden = empty;
    $("photoEmpty").hidden = !empty;
    $("photoExport").hidden = empty;
    $("photoMarkdown").value = "";
    $("photoPreview").width = 0;
    $("photoPreview").removeAttribute("aria-label");
    if (empty) return;
    const alt = drawPhoto($("photoPreview"), rows, t);
    $("photoPreview").setAttribute("aria-label", alt);
    const image = "![" + alt + "](pixel-crew.png)";
    $("photoMarkdown").value = $("photoLink").checked
      ? "[" +
        image +
        "](https://bingguanqi.github.io/pixel-crew/sessions.html#" +
        t("en", "zh") +
        ")"
      : image;
  }
  function open(rows, selected) {
    if (!rows.length || dialog.open) return;
    reset();
    frozen = rows;
    const initial = rows.find((r) => r.index === selected) || rows[0];
    for (const row of rows) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = row === initial;
      label.append(input, t("Desk ", "工位 ") + "ABCD"[row.index]);
      $("photoChoices").append(label);
    }
    $("photoLink").checked = false;
    update();
    dialog.showModal();
  }
  $("photoChoices").onchange = update;
  $("photoLink").onchange = update;
  $("photoClose").onclick = close;
  dialog.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  $("photoSave").onclick = () => {
    const a = document.createElement("a");
    a.download = "pixel-crew.png";
    a.href = $("photoPreview").toDataURL("image/png");
    a.click();
  };
  $("photoCopy").onclick = async () => {
    const key = version,
      field = $("photoMarkdown");
    try {
      await navigator.clipboard.writeText(field.value);
      if (key === version)
        $("photoStatus").textContent = t("Markdown copied", "已复制 Markdown");
    } catch {
      if (key !== version) return;
      field.focus();
      field.select();
      $("photoStatus").textContent = t(
        "Selected. Copy manually.",
        "已选中，请手动复制。",
      );
    }
  };
  return { open, close };
}
