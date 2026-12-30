import { motionGroups } from "./motion.mjs";

// Use aggregates only. Unlike a replay, this card intentionally has no
// request intervals, origin, filename or machine-readable replay payload.
export function waitCard(report, art, en) {
  const tr = (a, b) => (en ? a : b);
  const names = motionGroups(en);
  const rows = motionGroups(true)
    .map((label, i) => ({ i, label, ...report.groups[label] }))
    .filter((r) => r.calls)
    .sort((a, b) => b.aloneMs - a.aloneMs);
  const longest = report.longestWait;
  const name = names[rows.find((r) => r.label === longest.group).i];
  const largest = rows[0].aloneMs;
  const time = (ms) =>
    ms < 1000
      ? ms + " ms"
      : ms < 1000000
        ? ms / 1000 + " s"
        : ms < 86400000
          ? +(ms / 60000).toFixed(2) + " min"
          : +(ms / 86400000).toFixed(1) + " d";
  const labels = [
    tr("One pending", "单条请求"),
    tr("Two or more", "多条请求"),
    tr("None pending", "无请求等待"),
  ];
  const values = [report.aloneMs, report.overlapMs, report.gapMs];
  const mint = "#73efd3",
    purple = "#b6a0ff",
    grey = "#aab3cc",
    cream = "#fff9ee",
    gold = "#ffd694";
  const palette = [mint, purple, grey];
  const title = tr("Tool waits", "工具等待");
  const calls =
    report.calls + tr(report.calls === 1 ? " call" : " calls", " 次调用");
  const totals = calls + " · " + time(report.windowMs);
  const header = tr("Time as the only pending call", "按工具统计单独等待时间");
  const footer = tr("Longest single call", "最长单次等待");
  const alone = tr("Time alone", "单独等待");
  const note = report.excludedRecords
    ? tr("Excluded records", "排除记录") + " · " + report.excludedRecords
    : "";
  const details = labels
    .map((l, i) => l + " " + time(values[i]))
    .concat(
      rows.map((r) => names[r.i] + " " + alone + " " + time(r.aloneMs)),
      [
        footer +
          " · " +
          name +
          " " +
          time(longest.durationMs) +
          " · " +
          alone +
          " " +
          time(longest.aloneMs),
      ],
    )
    .join(". ");
  const bottom = 310 + rows.length * 88;
  const height = bottom + 151 + (note ? 52 : 0);
  const text = (
    x,
    y,
    size,
    label,
    fill = cream,
    anchor = "start",
    max = 760,
  ) => {
    const wide = Array.from(label).reduce(
      (w, c) => w + (c.charCodeAt(0) > 255 ? 1.06 : 0.65),
      0,
    );
    const font = Math.min(size, Math.floor(max / wide));
    return `<text x="${x}" y="${y}" font-size="${font}" text-anchor="${anchor}" fill="${fill}">${label}</text>`;
  };
  let offset = 0;
  const strip = values
    .map((n, i) => {
      const w = (696 * n) / (report.windowMs || 1),
        x = 32 + offset;
      offset += w;
      return (
        `<rect x="${x}" y="112" width="${w}" height="18" fill="${palette[i]}"/>` +
        text(148 + i * 232, 178, 37, time(n), palette[i], "middle", 222) +
        text(148 + i * 232, 214, 25, labels[i], cream, "middle", 222)
      );
    })
    .join("\n");
  const bars = rows
    .map((r, j) => {
      const y = 310 + 88 * j,
        value = r.aloneMs;
      const width = (268 * value) / (largest || 1);
      return `<g transform="translate(0 ${y})">
      <g transform="translate(29 -11) scale(1.27)" shape-rendering="crispEdges">${art.desks[r.i][0]}</g>
      ${text(130, 50, 31, names[r.i])}
      <rect x="276" y="28" width="268" height="24" rx="5" fill="#3c3a59"/>
      <rect x="276" y="28" width="${width}" height="24" rx="${Math.min(5, width / 2)}" fill="${mint}"/>
      ${text(716, 51, 34, time(value), mint, "end", 162)}
    </g>`;
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 ${height}" width="760" height="${height}" role="img">
<title>Pixel Crew · ${title} · ${totals}</title><desc>${details}${note ? ". " + note : ""}</desc>
<rect width="760" height="${height}" rx="28" fill="#1d1c33"/>
<g font-family="system-ui,sans-serif" font-weight="700" style="font-variant-numeric:tabular-nums">
<path fill="${mint}" d="M34 42h10v34H34zM50 30h10v46H50zM66 53h10v23H66z"/>
${text(94, 52, 24, "Pixel Crew", mint)}
${text(94, 85, 32, title)}
${text(728, 71, 32, totals, cream, "end", 390)}
<rect x="32" y="112" width="696" height="18" fill="#3c3a59"/>
${strip}
<rect x="18" y="246" width="724" height="${bottom - 228}" rx="19" fill="#292842"/>
${text(46, 293, 31, header)}
${bars}
<g transform="translate(0 ${bottom})">
${text(38, 70, 27, footer, grey)}
${text(720, 70, 27, alone, grey, "end")}
${text(38, 115, 34, name + " · " + time(longest.durationMs), gold, "start", 405)}
${text(720, 115, 34, time(longest.aloneMs), gold, "end", 250)}
${note ? text(38, 164, 26, note, grey) : ""}
</g>
</g></svg>`;
}
