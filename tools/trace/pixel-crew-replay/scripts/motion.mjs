import { encodeReplay } from "./parse.mjs";

// Only numeric measurements and fixed labels enter the picture.
// An imported SVG is never used as artwork.
export const motionFile = "pixel-crew-motion.svg";
const motionFaces = [1, 2, 3, 5, 4];
export const motionGroups = (en) =>
  en
    ? ["Shell", "Read", "Edit", "Search", "Other"]
    : ["终端", "读取", "编辑", "搜索", "其他"];
const motionColors = ["#80ebc5", "#ffce8b", "#ee97d4", "#acbaff", "#81d9ff"];

export function motionCard(data, art, en) {
  const { spans, elapsed, peak, at, overlap, skipped } = data;
  const tr = (eng, cn) => (en ? eng : cn);
  const time = (ms) => (ms < 1000 ? ms + " ms" : ms / 1000 + " s");
  const summary = [
    spans.length + tr(spans.length === 1 ? " call" : " calls", " 次调用"),
    tr("Peak ", "峰值 ") + peak,
    tr("Overlap ", "重叠 ") + time(overlap),
    ...(skipped ? [tr("Excluded ", "排除 ") + skipped] : []),
  ].join(" · ");
  const alt =
    tr("Tool waits", "工具等待时间") + " · " + time(elapsed) + " · " + summary;
  const metadata = encodeReplay(data);
  const x = (ms) => +((924 * ms) / (elapsed || 1)).toFixed(4);
  const rules = [];
  const deskRows = motionGroups(en)
    .map((name, i) => {
      const calls = spans.filter((s) => s.g === i);
      // An overlapping or adjacent request keeps the monitor lit, even if
      // another request at this desk has just returned.
      const ranges = [];
      for (const { a, b } of calls) {
        if (a === b) continue;
        const last = ranges.at(-1);
        if (last && last[1] >= a) last[1] = Math.max(last[1], b);
        else ranges.push([a, b]);
      }
      const lit = ranges.some(([a, b]) => a <= at && at < b);
      const id = "monitor" + i;
      if (ranges.length) {
        const pct = (ms) => ((100 * ms) / elapsed).toFixed(10) + "%";
        const keys = ranges
          .map(([a, b]) => pct(a) + "{opacity:1}" + pct(b) + "{opacity:0}")
          .join("");
        rules.push(
          "@keyframes " +
            id +
            "{0%{opacity:0}" +
            keys +
            "100%{opacity:0}}." +
            id +
            "{animation:" +
            id +
            " 12s steps(1,end) infinite}",
        );
      }
      const center = 104 + i * 204;
      return `<g transform="translate(${center} 0)">
  <g transform="translate(-86 145) scale(2.7)" shape-rendering="crispEdges">${art.desks[i][0]}
  <g class="${id}" opacity="${lit ? 1 : 0}">${art.desks[i][1]}</g></g>
  <text text-anchor="middle" y="362" font-size="${calls.length > 999 ? 21 : 25}" fill="${calls.length ? motionColors[i] : "#b2abc8"}">${name} × ${calls.length}</text></g>`;
    })
    .join("\n");
  const changes = new Map();
  for (const { a, b } of spans) {
    changes.set(a, (changes.get(a) || 0) + 1);
    changes.set(b, (changes.get(b) || 0) - 1);
  }
  let n = 0,
    path = "M0 0";
  for (const [ms, delta] of [...changes].sort((a, b) => a[0] - b[0])) {
    if (!delta) continue;
    n += delta;
    const y = Number(((-74 * n) / peak).toFixed(3));
    path += "H" + x(ms) + "V" + y;
  }
  path += "H924";
  const style = elapsed
    ? `<style>@media (prefers-reduced-motion: no-preference){
 ${rules.join("\n")}
 @keyframes sweep{from{transform:translateX(0)}to{transform:translateX(924px)}}
 .cursor{animation:sweep 12s linear infinite}
 }</style>`
    : "";
  // A motion-free viewer gets the same first peak as the interactive player.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="550" viewBox="0 0 1024 550" role="img">${metadata}
<title>${alt}</title>${style}
<rect width="1024" height="550" fill="#211d39"/>
<g transform="translate(0 68) scale(4 3.1)" shape-rendering="crispEdges">${art.window}</g>
<g fill="#faf9ff" font-family="system-ui,sans-serif" font-weight="700">
<text x="32" y="45" fill="#80ebc5" font-size="30">Pixel Crew</text>
<text x="992" y="44" font-size="${Math.min(27, Math.floor(1090 / summary.length))}" text-anchor="end">${summary}</text>
${deskRows}
<rect x="24" y="386" width="976" height="144" rx="16" fill="#131328"/>
<g transform="translate(50 482)">
<path d="M0 -74H924M0 -37H924M0 0H924" stroke="#454265" stroke-width="2" stroke-dasharray="6 6"/>
<path fill="#324c57" d="${path}Z"/>
<path fill="none" stroke="#80ebc5" stroke-width="4" d="${path}"/>
<g class="cursor" transform="translate(${x(at)} 0)"><path stroke="#ffdb94" stroke-width="4" d="M0 -84V5"/><circle cy="-84" r="6" fill="#ffdb94"/></g>
</g>
<g font-size="22"><text x="50" y="515">0</text><text x="512" y="515" text-anchor="middle" fill="#cbc5e5">${tr("Pending tool requests", "等待结果的工具请求数")}</text><text x="974" y="515" text-anchor="end">${time(elapsed)}</text></g>
</g></svg>`;
  const md =
    "![" +
    alt +
    "](" +
    motionFile +
    ")\n\n" +
    tr(
      "Lit desks are waiting for results. Counts include all matched calls. Times include queue and logging delays.",
      "亮屏表示正在等待结果。工位数字是匹配的总调用次数，时间包含排队和记录延迟。",
    ) +
    " " +
    tr("Open the [original SVG](", "下载[原图](") +
    motionFile +
    tr(") in [Pixel Crew Tool Replay](", ")，用 [Pixel Crew 工具回放](") +
    "https://github.com/BingGuanqi/pixel-crew/releases/tag/tools-v1.3.1)" +
    tr(".", "打开。") +
    "\n";
  return { svg, md, alt };
}
