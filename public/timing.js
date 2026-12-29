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
  for (const call of calls) {
    if (!call) return null;
    const { i, start, end } = call;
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

// Fixed office characters, encoded as opaque horizontal runs. The SVG
// contains no employee avatars, raster metadata, scripts or external assets.
function character(id, x, y) {
  const sprite = document.createElement("canvas");
  avatar(sprite, id);
  const { width, height } = sprite;
  const { data } = sprite.getContext("2d").getImageData(0, 0, width, height);
  const paths = new Map();
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width;) {
      const i = (row * width + col) * 4;
      if (!data[i + 3]) {
        col++;
        continue;
      }
      const color = (data[i] * 65536 + data[i + 1] * 256 + data[i + 2])
        .toString(16)
        .padStart(6, "0");
      let end = col + 1;
      while (
        end < width &&
        data
          .subarray(i, i + 4)
          .every((v, k) => v === data[(row * width + end) * 4 + k])
      )
        end++;
      paths.set(
        color,
        (paths.get(color) || "") +
          "M" +
          col +
          " " +
          row +
          "h" +
          (end - col) +
          "v1H" +
          col +
          "z",
      );
      col = end;
    }
  }
  const body = [...paths]
    .map(([color, d]) => '<path fill="#' + color + '" d="' + d + '"/>')
    .join("");
  return (
    '<g transform="translate(' +
    x +
    " " +
    y +
    ')" shape-rendering="crispEdges">' +
    body +
    "</g>"
  );
}

export function replayDuration(ms) {
  return Math.max(6000, Math.min(15000, ms));
}

export function timingSVG({ elapsed, overlap, count, rows }, english) {
  const tr = (cn, en) => (english ? en : cn);
  const height = 244 + rows.length * 68;
  const duration = replayDuration(elapsed) + "ms";
  const pct = (ms) => Number(((ms * 100) / elapsed).toFixed(7));
  const px = (ms) => Number(((ms * 506) / elapsed).toFixed(3));
  const stats = [
    [tr("交付用时", "To delivery"), seconds(elapsed)],
    [tr("并行时间", "Parallel time"), seconds(overlap)],
    [tr("模型调用", "Model calls"), String(count)],
  ];
  const styles = [
    "@keyframes sweep{from{transform:translateX(0)}to{transform:translateX(506px)}}",
    ".cursor{opacity:1;animation:sweep " + duration + " linear infinite}",
  ];
  const lanes = rows
    .map((row, i) => {
      const y = 190 + i * 68;
      const color = ["#c2abff", "#8df1d3", "#8ecaff", "#ffbf86", "#ffa6c8"][i];
      const active = new Map([
        [0, 0],
        [100, 0],
      ]);
      const bars = row
        .map(([a, b]) => {
          if (a === b) return "";
          active.set(pct(a), 1);
          active.set(pct(b), 0);
          return (
            '<rect x="' +
            (128 + px(a)) +
            '" y="' +
            (y + 17) +
            '" width="' +
            Math.max(1, px(b - a)) +
            '" height="20" rx="5" fill="' +
            color +
            '"/>'
          );
        })
        .join("");
      const frames = [...active]
        .sort(([a], [b]) => a - b)
        .map(([time, on]) => time + "%{opacity:" + on + "}")
        .join("");
      styles.push(
        "@keyframes active" + i + "{" + frames + "}",
        ".glow" +
          i +
          "{animation:active" +
          i +
          " " +
          duration +
          " steps(1,end) infinite}",
      );
      const total = row.reduce((s, [a, b]) => s + (b - a), 0);
      return (
        '<rect class="glow' +
        i +
        '" x="20" y="' +
        (y - 1) +
        '" width="760" height="56" rx="12" opacity="0" fill="' +
        color +
        '" fill-opacity=".12" stroke="' +
        color +
        '"/>' +
        character([5, 1, 4, 2, 3][i], 30, y + 5) +
        '<text x="85" y="' +
        (y + 35) +
        '" font-size="23" fill="' +
        color +
        '">' +
        String.fromCharCode(65 + i) +
        "</text>" +
        '<rect x="128" y="' +
        (y + 17) +
        '" width="506" height="20" rx="5" fill="#464564"/>' +
        bars +
        '<text x="763" y="' +
        (y + 34) +
        '" text-anchor="end" font-size="20">' +
        seconds(total) +
        "</text>"
      );
    })
    .join("\n");
  const summary = stats
    .map(([k, v], i) => {
      const x = 24 + 254 * i;
      return (
        '<rect x="' +
        x +
        '" y="74" width="244" height="90" rx="13" fill="#353358"/>' +
        '<text x="' +
        (x + 18) +
        '" y="105" font-size="18" fill="#d6d1ff">' +
        k +
        "</text>" +
        '<text x="' +
        (x + 18) +
        '" y="143" font-size="30" fill="' +
        (i === 1 ? "#91f2d3" : "white") +
        '">' +
        v +
        "</text>"
      );
    })
    .join("\n");
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="' +
      height +
      '" viewBox="0 0 800 ' +
      height +
      '" role="img">',
    "<title>Pixel Crew · " +
      stats.map(([k, v]) => k + " " + v).join(" · ") +
      "</title>",
    "<style>@media (prefers-reduced-motion:no-preference){" +
      styles.join("\n") +
      "}</style>",
    '<rect width="800" height="' + height + '" rx="20" fill="#1f1e3c"/>',
    '<g fill="white" font-family="system-ui,sans-serif" font-weight="650">',
    character(8, 20, 13),
    '<text x="74" y="45" font-size="26">Pixel Crew</text>',
    '<text x="773" y="44" text-anchor="end" font-size="19" fill="#d6d1ff">' +
      tr("模型协作回放", "Model call replay") +
      "</text>",
    summary,
    lanes,
    '<path class="cursor" opacity="0" stroke="white" stroke-width="3" d="M128 187V' +
      (height - 64) +
      '"/>',
    '<text x="28" y="' +
      (height - 25) +
      '" font-size="17" fill="#cdc9eb">' +
      tr(
        "并行时间只统计至少两个模型调用重叠的时段。",
        "Parallel time counts periods with two or more active calls.",
      ) +
      "</text>",
    "</g>",
    "</svg>",
    "",
  ].join("\n");
}
