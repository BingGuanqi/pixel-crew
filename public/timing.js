import { avatar } from "./art.js";

// Only relative numeric fields cross the boundary into the renderer.
export function timing({ startedAt, deliveredAt, calls }) {
  if (
    !Number.isSafeInteger(startedAt) ||
    !Number.isSafeInteger(deliveredAt) ||
    deliveredAt <= startedAt ||
    !Array.isArray(calls) ||
    !calls.length
  )
    return null;
  const lanes = new Map(),
    edges = [];
  for (const { i, start, end } of calls) {
    if (
      ![i, start, end].every(Number.isSafeInteger) ||
      i < 0 ||
      i > 4 ||
      start < startedAt ||
      end > deliveredAt ||
      end < start
    )
      return null;
    if (!lanes.has(i)) lanes.set(i, []);
    lanes.get(i).push([start - startedAt, end - startedAt]);
    edges.push([start, 1], [end, -1]);
  }
  let active = 0,
    previous = startedAt,
    overlap = 0;
  for (const [time, delta] of edges.sort((a, b) => a[0] - b[0])) {
    if (active >= 2) overlap += time - previous;
    previous = time;
    active += delta;
  }
  const rows = Array.from(lanes.keys())
    .sort((a, b) => a - b)
    .map((i) => lanes.get(i).sort((a, b) => a[0] - b[0]));
  if (rows.some((row) => row.some(([start], i) => i && start < row[i - 1][1])))
    return null;
  return {
    elapsed: deliveredAt - startedAt,
    overlap,
    count: calls.length,
    rows,
  };
}

const seconds = (ms) => (ms / 1000).toFixed(3) + " s";
export function drawTiming(canvas, { elapsed, overlap, count, rows }, english) {
  const tr = (cn, en) => (english ? en : cn);
  const w = 1080,
    h = 334 + rows.length * 92;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const box = (x, y, width, height, color, r = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, r);
    ctx.fill();
  };
  const text = (value, x, y, size, color = "#ffffff", right = false) => {
    ctx.font = "bold " + size + "px system-ui, sans-serif";
    ctx.textAlign = right ? "right" : "left";
    ctx.fillStyle = color;
    ctx.fillText(value, x, y);
  };
  const sprite = document.createElement("canvas");
  function person(i, x, y) {
    avatar(sprite, i);
    ctx.drawImage(sprite, x, y, 72, 66);
  }
  ctx.imageSmoothingEnabled = false;
  box(0, 0, w, h, "#191932");
  person(8, 25, 15);
  text("Pixel Crew", 108, 63, 36);
  text(
    tr("模型协作时间线", "Model call timeline"),
    w - 44,
    59,
    27,
    "#cac5ff",
    true,
  );
  const stats = [
    [tr("交付用时", "To delivery"), seconds(elapsed)],
    [tr("并行时间", "Parallel time"), seconds(overlap)],
    [tr("模型调用", "Model calls"), String(count)],
  ];
  stats.forEach(([label, value], i) => {
    const x = 40 + i * 340;
    box(x, 100, 320, 120, "#302e55", 16);
    text(label, x + 24, 141, 24, "#d5d0f8");
    text(value, x + 24, 193, 39, i === 1 ? "#8df1d3" : "#ffffff");
  });
  rows.forEach((row, i) => {
    const y = 244 + i * 92;
    const color = ["#c2abff", "#8df1d3", "#8ecaff", "#ffbf86", "#ffa6c8"][i];
    person([5, 1, 4, 2, 3][i], 30, y);
    text(String.fromCharCode(65 + i), 108, y + 45, 32, color);
    box(166, y + 20, 666, 28, "#393858", 6);
    for (const [a, b] of row) {
      const x = 166 + (666 * a) / elapsed;
      box(
        Math.min(x, 830),
        y + 20,
        Math.max(2, (666 * (b - a)) / elapsed),
        28,
        color,
        5,
      );
    }
    text(
      seconds(row.reduce((sum, [a, b]) => sum + b - a, 0)),
      1034,
      y + 44,
      28,
      "#ffffff",
      true,
    );
  });
  box(40, h - 80, 1000, 2, "#393858");
  text(
    tr(
      "并行时间按至少两个调用同时进行的时段计算。",
      "Parallel time counts periods with 2+ simultaneous calls.",
    ),
    40,
    h - 32,
    22,
    "#ccc9ed",
  );
  canvas.setAttribute(
    "aria-label",
    stats.map(([label, value]) => label + " " + value).join(" · ") +
      " · " +
      rows
        .map(
          (r, i) =>
            String.fromCharCode(65 + i) +
            " " +
            seconds(r.reduce((s, [a, b]) => s + b - a, 0)),
        )
        .join(" · "),
  );
}
