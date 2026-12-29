// Always show the full returned sample. Never include branch names, job names,
// run titles or log text. This canvas is also the exact download preview.
function drawCard() {
  const canvas = $("card"),
    ctx = canvas.getContext("2d");
  const ink = "#29223f",
    muted = "#645e79";
  const box = (x, y, w, h, r, c) => {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };
  function write(
    value,
    x,
    y,
    size,
    weight,
    color = ink,
    align = "left",
    width = 1120,
  ) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = weight + " " + size + "px system-ui,sans-serif";
    while (size > 26 && ctx.measureText(value).width > width)
      ctx.font = weight + " " + --size + "px system-ui,sans-serif";
    if (ctx.measureText(value).width > width) {
      let len = 24;
      while (
        len > 2 &&
        ctx.measureText(value.slice(0, len) + "…" + value.slice(-len)).width >
          width
      )
        len--;
      value = value.slice(0, len) + "…" + value.slice(-len);
    }
    ctx.fillText(value, x, y);
  }
  const counts = labels().map(
    (_, i) => data.rows.filter((r) => indexOfRun(r) === i).length,
  );
  ctx.imageSmoothingEnabled = false;
  box(0, 0, 1200, 630, 0, "#f6f4ff");
  ctx.drawImage($("logo"), 38, 16, 66, 60);
  write("Pixel Crew", 114, 58, 30, 850);
  write("/  GitHub Actions", 300, 58, 26, 650, muted);
  const stamp =
    new Date(data.at).toISOString().slice(0, 16).replace("T", " ") + " UTC";
  const stampLabel = problem
    ? tr("Previous results · ", "上次结果 · ") + stamp
    : stamp;
  write(
    stampLabel,
    1152,
    56,
    23,
    600,
    problem ? "#98480f" : muted,
    "right",
    558,
  );
  const name = $("hideName").checked
    ? tr("Workflow snapshot", "工作流快照")
    : data.repo;
  write(name, 48, 146, 56, 800, ink, "left", 1104);
  for (let i = 0; i < 3; i++) {
    const x = 48 + i * 374,
      y = 186,
      canvases = buttons[i].querySelectorAll("canvas");
    box(x, y + 6, 356, 252, 16, ink);
    box(x, y, 356, 252, 16, ink);
    box(x + 4, y + 4, 348, 244, 12, colors[i]);
    write(labels()[i], x + 22, y + 44, 25, 750);
    write(String(counts[i]), x + 333, y + 46, 33, 850, ink, "right");
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x + 4, y + 65, 348, 183, [0, 0, 12, 12]);
    ctx.clip();
    ctx.drawImage(canvases[0], x + 4, y + 65, 348, 183);
    for (let k = 0; k < 2; k++) {
      let sprite = canvases[k + 1];
      if (i === 0) {
        sprite = make("canvas");
        desk(
          sprite,
          k + 4,
          k < data.rows.filter((r) => r.status === "in_progress").length,
          0,
        );
      }
      ctx.drawImage(sprite, x + 27 + k * 154, y + 128, 144, 110);
    }
    ctx.restore();
  }
  write(
    tr(
      (problem ? "Saved " : "Latest ") +
        data.rows.length +
        " runs · All branches",
      (problem ? "已保存 " : "最近 ") + data.rows.length + " 次运行 · 全部分支",
    ),
    48,
    505,
    25,
    720,
  );
  write(
    tr("Other outcomes", "其他结果") + "  " + counts[3],
    1152,
    505,
    23,
    650,
    muted,
    "right",
  );
  const palette = ["#4878c5", "#d46139", "#218663", "#938eae"];
  const order = [...data.rows]
      .reverse()
      .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)),
    step = 1104 / order.length;
  order.forEach((run, i) =>
    box(
      48 + i * step,
      527,
      step - Math.min(6, step * 0.14),
      28,
      5,
      palette[indexOfRun(run)],
    ),
  );
  write(tr("Oldest", "较早"), 48, 596, 21, 600, muted);
  write(tr("Newest", "最新"), 1152, 596, 21, 600, muted, "right");
  write(
    $("hideName").checked
      ? "GitHub Actions"
      : "github.com/BingGuanqi/pixel-crew",
    600,
    596,
    21,
    650,
    muted,
    "center",
  );
  canvas.setAttribute(
    "aria-label",
    name +
      " · " +
      stampLabel +
      " · " +
      labels()
        .map((label, i) => label + " " + counts[i])
        .join(" · "),
  );
}
$("preview").onclick = () => {
  drawCard();
  $("sheet").showModal();
};
$("hideName").onchange = drawCard;
$("dismiss").onclick = () => $("sheet").close();
$("save").onclick = () => {
  const a = make("a");
  a.download =
    (problem ? "pixel-crew-actions-previous-" : "pixel-crew-actions-") +
    new Date(data.at).toISOString().slice(0, 10) +
    ".png";
  a.href = $("card").toDataURL("image/png");
  a.click();
};
