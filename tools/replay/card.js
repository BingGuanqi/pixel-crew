import { callsAt, replayStops, replayPlan } from "../../public/replay.js";

// This renderer runs in the offline viewer and in the README build.
// Emit only pixel paths from the local room and avatar drawing functions.
export function deskArt(faces) {
  function pixels(w, h, draw, base) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    draw(canvas);

    const data = new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
    const rows = new Map();
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w;) {
        const i = y * w + x,
          color = data[i];
        let n = 1;
        while (x + n < w && data[i + n] === color) n++;
        if (
          color &&
          (!base || base.data.slice(i, i + n).some((c) => c !== color))
        ) {
          const hex = Array.from(new Uint8Array(data.buffer, i * 4, 3), (v) =>
            v.toString(16).padStart(2, "0"),
          ).join("");
          rows.set(hex, (rows.get(hex) || "") + "M" + x + " " + y + "h" + n);
        }
        x += n;
      }
    return {
      data,
      svg: Array.from(
        rows,
        ([c, d]) => '<path stroke="#' + c + '" d="' + d + '"/>',
      ).join("\n"),
    };
  }
  const desks = faces.map((i) => {
    const idle = pixels(64, 64, (c) => deskSprite(c, i, false));
    const active = pixels(64, 64, (c) => deskSprite(c, i, true), idle);
    return [idle.svg, active.svg];
  });
  return { window: pixels(256, 84, skyline).svg, desks };
}
// A 15 s playback followed by a short hold at human review.
// The static frame shows the overlap, including when animation is disabled.
export function deskCover(trace, art, en, annotated = false) {
  const style = [];
  function animate(name, slots) {
    const at = (t) =>
      ((((100 * t) / trace.elapsed) * 15) / 17).toFixed(annotated ? 6 : 10) +
      "%";
    const stops = slots
      .filter(([a, b]) => b > a)
      .map(([a, b]) => at(a) + "{opacity:1}" + at(b) + "{opacity:0}")
      .join("");
    style.push(
      "@keyframes " +
        name +
        "{0%{opacity:0}" +
        stops +
        "100%{opacity:0}}." +
        name +
        "{animation:" +
        name +
        " 17s steps(1,end) infinite}",
    );
  }
  // Only the published recording has verified roles. Imported traces
  // carry lane IDs, never names, roles, or a claim about the outcome.
  const names = !annotated
    ? trace.rows.map(
        (slots, i) => String.fromCharCode(65 + i) + " × " + slots.length,
      )
    : en
      ? ["QA lead", "Review A", "Review B"]
      : ["质量主管", "代码审查 A", "代码审查 B"];
  function story() {
    const phases = en
      ? ["Planning", "Parallel review", "Final check", "Your decision"]
      : ["主管拆解任务", "双人并行审查", "主管汇总复核", "交给你验收"];
    const [lead, a, b] = trace.rows;
    const both = Math.max(a[0][0], b[0][0]);
    const times = [
      [0, both],
      [both, lead[1][0]],
      [lead[1][0], trace.elapsed],
      [trace.elapsed, (trace.elapsed * 17) / 15],
    ];
    return times
      .map((slot, i) => {
        animate("stage" + i, [slot]);
        return (
          '<text class="stage' +
          i +
          '" opacity="' +
          Number(i === 1) +
          '" x="512" y="62">' +
          phases[i] +
          "</text>"
        );
      })
      .join("\n");
  }
  const { calls, peak, atPeak } = replayPlan(trace);
  function activity() {
    const stops = replayStops(calls, trace.elapsed);
    const spans = Array.from({ length: peak + 1 }, () => []);
    for (let i = 0; i < stops.length - 1; i++) {
      const t = stops[i];
      spans[callsAt(calls, t).length].push([t, stops[i + 1]]);
    }
    spans[0].push([trace.elapsed, (trace.elapsed * 17) / 15]);
    return spans
      .map((slots, n) => {
        if (!slots.length) return "";
        const label = en ? n + " active" : n + " 人调用中";
        animate("active" + n, slots);
        return `<text class="active${n}" opacity="${Number(n === peak)}" x="512" y="62">${label}</text>`;
      })
      .join("\n");
  }
  const signs = annotated ? story() : activity();
  const scale = Math.min(1, 3 / trace.rows.length);
  const desks = trace.rows
    .map((slots, i) => {
      const n = trace.rows.length;
      const x = n === 3 ? [43, 128, 213][i] : Math.round((256 * (i + 0.5)) / n);
      // Narrow desks still need a full-height counter and timeline.
      const sprite = `translate(${-128 * scale} ${314 - 248 * scale}) scale(${4 * scale})`;
      const badge = scale === 1 ? "" : `<g transform="scale(${scale} 1)">`;
      const label =
        scale === 1 ? "" : ` transform="scale(${Math.min(1.45, 1 / scale)} 1)"`;
      animate("work" + i, slots);
      const active =
        'class="work' +
        i +
        '" opacity="' +
        Number(
          atPeak !== null && slots.some(([a, b]) => a <= atPeak && atPeak < b),
        ) +
        '"';
      const [idle, working] = art.desks[i];
      return `<g transform="translate(${x * 4} 0)">
<g shape-rendering="crispEdges" transform="${sprite}">
${idle}
<g ${active}>
${working}
<path fill="#8efbce" d="M47 28h3v3h-3zM52 28h3v3h-3zM57 28h3v3h-3z"/>
</g></g>
${badge}<rect x="-146" y="324" width="292" height="64" rx="14" fill="#413963"/>
<rect ${active} x="-146" y="324" width="292" height="64" rx="14" fill="#12655e" stroke="#73f9c1" stroke-width="4"/>
<text y="370"${label}>${names[i]}</text>
<rect x="-136" y="403" width="272" height="10" fill="#51456c"/>
${slots
  .filter(([s, e]) => s < e)
  .map(
    ([s, e]) =>
      '<rect x="' +
      (-136 + (272 * s) / trace.elapsed).toFixed(2) +
      '" y="403" width="' +
      ((272 * (e - s)) / trace.elapsed).toFixed(2) +
      '" height="10" fill="#ffca87"/>',
  )
  .join("")}
<path class="play" d="M-139 396h6v24h-6z" opacity="0" fill="#fff"/>${badge ? "</g>" : ""}
</g>`;
    })
    .join("\n");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="436" viewBox="0 0 1024 436" role="img">
<title>${!annotated ? (en ? "Model calls per agent" : "各员工的模型调用次数") : en ? "QA lead, two parallel reviews and a final check" : "质量主管拆单、两人并行审查、主管复核"} · Pixel Crew</title>
<style>@media (prefers-reduced-motion:no-preference){
${style.join("\n")}
@keyframes play{0%{transform:translateX(0)}88.235294%,100%{transform:translateX(272px)}}
.play{opacity:1;animation:play 17s linear infinite}
}</style>
<rect width="1024" height="436" rx="26" fill="#221d3e"/>
<g shape-rendering="crispEdges" transform="translate(0 2) scale(4)">
${art.window}
</g>
<g font-family="system-ui,sans-serif" font-size="40" font-weight="700" text-anchor="middle" fill="#fff">
<rect x="288" y="10" width="448" height="76" rx="14" fill="#231e42" stroke="#bc9beb" stroke-width="4"/>
${signs}
${desks}
</g></svg>\n`;
}

export function stillCover(svg) {
  return svg.replace(/<style>[^]*?<\/style>/, "");
}
