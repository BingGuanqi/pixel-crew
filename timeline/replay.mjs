// Count each job at most once, even when its reported steps overlap.
// Keep measurements inside the job's span. Runner and job clocks can differ.
export function stepCoverage(lanes) {
  const events = [];
  let clipped = false;
  const intervals = [];
  for (const { job, start, end } of lanes) {
    const parts = [];
    if (!Array.isArray(job.steps)) return null;
    for (const step of job.steps) {
      if (step?.conclusion === "skipped") continue;
      if (
        step?.status !== "completed" ||
        typeof step.started_at !== "string" ||
        typeof step.completed_at !== "string"
      )
        return null;
      const from = Date.parse(step.started_at);
      const to = Date.parse(step.completed_at);
      if (!Number.isFinite(from) || !Number.isFinite(to) || to < from)
        return null;
      const left = Math.max(start, from),
        right = Math.min(end, to);
      if (from < start || to > end) clipped = true;
      if (right > left) parts.push([left, right]);
    }
    // The summary and the replay use the same per-job union.
    const merged = [];
    for (const [left, right] of parts.sort((a, b) => a[0] - b[0])) {
      const prev = merged.at(-1);
      if (prev && prev[1] >= left) prev[1] = Math.max(prev[1], right);
      else merged.push([left, right]);
    }
    intervals.push(merged);
    for (const [left, right] of merged) {
      events.push([left, job.id, 1], [right, job.id, -1]);
    }
  }

  const active = new Map();
  let covered = 0,
    overlap = 0,
    previous = 0;
  for (const [time, id, change] of events.sort((a, b) => a[0] - b[0])) {
    if (active.size) covered += time - previous;
    if (active.size > 1) overlap += time - previous;
    const count = (active.get(id) ?? 0) + change;
    if (count) active.set(id, count);
    else active.delete(id);
    previous = time;
  }
  return { covered, overlap, clipped, intervals };
}

// Only controlled labels, job ordinals and relative timings enter the SVG.
// No names, links, commands, absolute dates or remote assets.
export function replaySvg({ lanes, start, elapsed }, steps, zh) {
  if (steps.intervals.reduce((n, row) => n + row.length, 0) > 2000) return "";
  const tr = (en, cn) => (zh ? cn : en);
  const sec = (ms) => ms / 1000 + tr(" s", " 秒");
  const width = 734;
  const x = (offset) => +((width * offset) / elapsed).toFixed(6);
  const pct = (time) => ((100 * (time - start)) / elapsed).toFixed(10) + "%";
  const paint = ["#6eeac6", "#ffba74", "#b8a2ff", "#ff8da9", "#85cfff"];
  const height = 158 + 96 * lanes.length;
  const rules = [];
  const rows = lanes
    .map((lane, i) => {
      const slots = steps.intervals[i];
      const color = paint[i % paint.length];
      const label = tr("Job ", "任务 ") + (i + 1);
      const active = slots
        .map(([a, b]) => pct(a) + "{opacity:1}" + pct(b) + "{opacity:0}")
        .join("");
      if (active)
        rules.push(
          "@keyframes led" +
            i +
            "{0%{opacity:0}" +
            active +
            "100%{opacity:0}}.led" +
            i +
            "{animation:led" +
            i +
            " 14s steps(1,end) infinite}",
        );
      const band = (a, b, c, y, h) =>
        '<rect x="' +
        x(a - start) +
        '" y="' +
        y +
        '" width="' +
        x(b - a) +
        '" height="' +
        h +
        '" fill="' +
        c +
        '"/>';
      const bars = slots.map(([a, b]) => band(a, b, color, -15, 30)).join("");
      return `<g transform="translate(0 ${126 + i * 96})">
<g transform="translate(26 -32) scale(4)" shape-rendering="crispEdges">
<path fill="#090f25" d="M1 5h16v10H1zM3 15h4v2H3zM11 15h4v2h-4z"/>
<path fill="${color}" d="M8 0h2v3H8zM3 3h12v1h1v1h1v8h-1v1H2v-1H1V5h1V4h1zM0 7h1v4H0zM17 7h1v4h-1zM4 14h2v2H4zM12 14h2v2h-2z"/>
<path fill="#19213f" d="M4 6h10v1h1v4h-1v1H4v-1H3V7h1z"/>
<path fill="#fff" d="M3 4h5v1H3zM6 9h2v1H6zM10 9h2v1h-2z"/>
<g class="led${i}" opacity="0"><path fill="${color}" d="M4 6h10v1h1v4h-1v1H4v-1H3V7h1z"/><path fill="#0c2236" d="M6 7h2v4H6zM10 7h2v4h-2z"/><path fill="#fff" d="M7 0h4v2H7z"/></g>
</g>
<text x="120" y="12" font-size="34" fill="${color}">${label}</text>
<g transform="translate(294 0)">
<rect y="-22" width="${width}" height="44" rx="6" fill="#11172e"/>
${band(lane.start, lane.end, "#465372", -19, 38)}
${bars}
</g></g>`;
    })
    .join("\n");
  const title = tr("CI step replay", "CI 步骤回放");
  const legend = tr(
    "Gray = job span. Color = recorded steps.",
    "灰色为任务跨度，彩色为有记录的步骤。",
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}" role="img">
<title>Pixel Crew · ${title} · ${sec(elapsed)}</title>
<desc>${legend}</desc>
<style>@media (prefers-reduced-motion:no-preference){
${rules.join("\n")}
@keyframes play{from{transform:translateX(0)}to{transform:translateX(${width}px)}}
.play{opacity:1;animation:play 14s linear infinite}
}</style>
<rect width="1080" height="${height}" rx="28" fill="#202943"/>
<g font-family="system-ui,sans-serif" font-weight="700" fill="#f4f6ff">
<path fill="#6eeac6" d="M36 25h10v30H36zM52 15h10v40H52zM68 34h10v21H68z"/>
<text x="106" y="54" font-size="37">${title}</text>
<text x="1028" y="53" text-anchor="end" font-size="32" fill="#c2cde8">0 → ${sec(elapsed)}</text>
<path stroke="#394766" stroke-width="2" d="M32 77H1048M32 ${height - 80}H1048"/>
${rows}
<g transform="translate(294 86)"><path class="play" opacity="0" fill="#fff" d="M-9 0h18L2 10v${height - 186}h-4V10z"/></g>
<g font-size="${elapsed >= 1e9 ? 23 : 31}">
<text x="36" y="${height - 30}" fill="#c2cde8">${tr("Step coverage", "步骤覆盖")} · ${sec(steps.covered)}</text>
<text x="1040" y="${height - 30}" text-anchor="end" fill="#6eeac6">${tr("Step overlap", "跨任务重叠")} · ${sec(steps.overlap)}</text>
</g></g></svg>\n`;
}

// Embedded SVGs may ignore the host's media preference. Let the host
// choose a style-free image before loading the animated one.
export function replayFiles(svg, zh) {
  return {
    "pixel-crew.svg": svg,
    "pixel-crew-still.svg": svg.replace(/<style>[^]*?<\/style>/, ""),
    "embed.md": `<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-still.svg">
  <img src="pixel-crew.svg" alt="${zh ? "CI 步骤回放" : "CI step replay"}">
</picture>
`,
  };
}
