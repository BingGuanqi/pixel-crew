// The room is decorative. Every interactive surface is a native button
// and every change in activity comes from the same clock as the chart.
function skyline(canvas) {
  const ctx = canvas.getContext("2d");
  const block = (x, y, w, h, fill) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w, h);
  };
  const sky = ctx.createLinearGradient(0, 0, 0, 57);
  ["#48418c", "#9364bd", "#ed87ae", "#ffcf99"].forEach((c, i) =>
    sky.addColorStop(i / 3, c),
  );
  block(0, 0, 256, 84, sky);
  for (let i = 0; i < 42; i++)
    block((i * 41) % 256, (i * 31) % 28, 1, 1, "#fcdaf4");
  for (const x of [39, 97, 150, 237]) {
    block(x, 10, 1, 5, "#fff4c4");
    block(x - 2, 12, 5, 1, "#fff4c4");
  }
  block(189, 9, 8, 14, "#fff5c3");
  block(186, 12, 14, 8, "#fff5c3");
  block(187, 10, 12, 12, "#fff5c3");
  for (let i = 0; i < 28; i++) {
    const x = i * 10,
      y = 26 + ((i * 11) % 15);
    block(x, y, 10, 32, "#9868a6");
    block(x + 1, y - 3, 4, 4, "#9868a6");
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 13,
      y = 30 + ((i * 7) % 17);
    block(x + 6, y - 8, 1, 8, "#58487f");
    block(x + 6, y - 9, 1, 1, "#ffdc9c");
    block(x, y, 12, 27, "#67518f");
    block(x, y, 3, 27, "#554179");
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 2; k++)
        block(
          x + 4 + k * 4,
          y + 3 + j * 4,
          2,
          2,
          (k + i + j * 3) % 5 < 2 ? "#ffbf94" : "#9270ab",
        );
  }
  for (const x of [0, 62, 125, 207, 251]) {
    block(x, 0, 5, 56, "#292449");
    block(x + 4, 0, 1, 56, "#5a4a77");
  }
  for (const y of [0, 26, 54]) {
    block(0, y, 256, 3, "#30274e");
    block(0, y + 3, 256, 1, "#735281");
  }
  block(0, 58, 256, 26, "#403261");
  for (const x of [11, 80, 171, 241]) {
    block(x, 0, 1, 11, "#211e3c");
    block(x - 2, 9, 5, 3, "#342746");
    block(x - 4, 12, 9, 2, "#211e3c");
    block(x - 3, 14, 7, 1, "#ffc28a");
    block(x - 2, 15, 5, 2, "#fff6bd");
  }
  for (const x of [2, 18, 225, 243]) {
    for (let i = 0; i < 7; i++) {
      block(x + i, 2 * i, 1, 5, "#263955");
      block(
        x + i - 1 + 2 * (i % 2),
        2 * i,
        3,
        3,
        i % 2 ? "#3d877c" : "#54ba94",
      );
    }
  }
  block(0, 69, 256, 15, "#221d3e");
  block(0, 70, 256, 5, "#e39479");
  block(0, 70, 256, 1, "#ffd69f");
  block(0, 75, 256, 2, "#975673");
  for (let x = 0; x < 256; x += 24) block(x, 72, 14, 1, "#cd786e");
}

function deskSprite(canvas, i, active) {
  const ctx = canvas.getContext("2d");
  const r = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const ink = "#26203d";
  ctx.clearRect(0, 0, 64, 64);
  const sprite = document.createElement("canvas");
  avatar(sprite, i, active);
  r(14, 28, 36, 27, ink);
  r(16, 30, 32, 25, "#584879");
  ctx.drawImage(sprite, 8, 10);
  // A monitor and a small personal item at each station.
  r(27, 41, 27, 18, ink);
  r(29, 43, 23, 13, active ? "#184553" : "#484969");
  r(38, 58, 5, 3, ink);
  r(33, 60, 15, 2, ink);
  if (active) {
    r(31, 45, 4, 1, "#acfde0");
    r(37, 45, 9, 1, "#f6cd94");
    r(32, 48, 15, 1, "#70dfc8");
    r(32, 51, 6, 1, "#dfa3fb");
    r(39, 51, 8, 1, "#9dffdc");
    r(31, 53, 2, 1, "#fffcca");
  } else r(38, 49, 5, 2, "#aea2ca");
  if (i % 2) {
    r(6, 51, 12, 2, ink);
    r(7, 53, 10, 7, ink);
    r(8, 53, 8, 6, "#e8a27e");
    r(11, 42, 3, 10, "#408478");
    r(5, 44, 5, 4, "#72d5a2");
    r(8, 47, 4, 3, "#51a08b");
    r(14, 41, 5, 5, "#a4ecc2");
    r(12, 46, 4, 3, "#5bbc9a");
  } else {
    r(6, 52, 15, 6, ink);
    r(6, 50, 11, 10, ink);
    r(8, 52, 7, 6, "#ffedba");
    r(17, 54, 2, 2, "#e29473");
    r(8, 52, 7, 1, "#b77266");
  }
}

// Use the README portraits for the recorded QA handoff only.
function portrait(i, original) {
  return original ? [4, 5, 6][i] : i;
}
function desks(trace, people, original, selected) {
  const board = byId("desks");
  board.replaceChildren();
  const notes = original
    ? [
        [
          tr(
            "主管把启动脚本和验收步骤分给两位审查员。",
            "The lead split the brief into a script check and an approval check.",
          ),
          tr(
            "主管合并了两条回复，核对行数后提交验收。",
            "The lead combined both replies and checked the two-line limit.",
          ),
        ],
        [
          tr(
            "快照中有 start。审查员只核对了名称，没有运行脚本。",
            "Review A found start in the snapshot. The script was never run.",
          ),
        ],
        [
          tr(
            "验收步骤来自派单要求。审查员当时还看不到合并后的两行提示。",
            "Review B checked the supplied steps. The combined tip was not available yet.",
          ),
        ],
      ]
    : null;
  const alias = (i) => String.fromCharCode(65 + i);
  const name = (i) => people[i]?.name || tr("员工 ", "Agent ") + alias(i);
  const seats = trace.rows.map((row, i) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "desk";
    el.setAttribute("aria-controls", "receipt");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    canvas.setAttribute("aria-hidden", "true");
    const tag = document.createElement("span");
    tag.textContent = original ? name(i) : alias(i);
    el.append(canvas, tag);
    el.setAttribute("aria-describedby", "receipt");
    board.append(el);
    el.onclick = () => {
      const next = selected?.lane === i ? (selected.index + 1) % row.length : 0;
      selected = { lane: i, index: next };
      jump(row[next][0], false);
    };
    return { el, canvas };
  });
  let lastFrame;
  function paint(ms, active, inspect) {
    if (inspect) selected = inspect;
    // A zero-length call can be inspected, but is never shown as busy.
    const chosen = selected && trace.rows[selected.lane][selected.index];
    if (chosen && !(chosen[0] === ms || (chosen[0] < ms && ms < chosen[1])))
      selected = null;
    const focus = selected || active[0];
    const frame = [
      ms === 0,
      ms === trace.elapsed,
      focus?.lane,
      focus?.index,
      ...active.map((c) => c.lane + "." + c.index),
    ].join("/");
    if (lastFrame === frame) return;
    lastFrame = frame;
    seats.forEach(({ el, canvas }, i) => {
      const live = active.find((c) => c.lane === i);
      const state = live ? String(live.index + 1) : "";
      if (el.dataset.call !== state) {
        el.dataset.call = state;
        deskSprite(canvas, portrait(i, original), !!live);
        el.setAttribute(
          "aria-label",
          name(i) +
            " · " +
            (live
              ? tr("调用中 ", "Active ") + alias(i) + state
              : tr("无模型调用", "No call")) +
            " · " +
            tr("跳到调用", "Jump to call"),
        );
      }
      const pressed = String(focus?.lane === i);
      if (el.getAttribute("aria-pressed") !== pressed)
        el.setAttribute("aria-pressed", pressed);
    });
    if (!focus) {
      set(
        "stamp",
        ms === trace.elapsed
          ? tr("已交付", "Delivered")
          : ms === 0
            ? tr("回放起点", "Start of replay")
            : tr("无模型调用", "No calls"),
      );
      set(
        "reading",
        tr(
          "点工位跳到该员工的调用，再点可切换下一次。",
          "Select a desk to jump to a call. Select it again to cycle through calls.",
        ),
      );
      return;
    }
    const { lane, index } = focus;
    const [a, b] = trace.rows[lane][index];
    set(
      "stamp",
      alias(lane) +
        (index + 1) +
        " · " +
        name(lane) +
        " · " +
        format(a) +
        " – " +
        format(b),
    );
    set(
      "reading",
      notes
        ? notes[lane][index]
        : tr(
            "本次调用 " + format(b - a) + "，匿名回执只记录时间。",
            "Call duration " +
              format(b - a) +
              ". Anonymous reports contain timing only.",
          ),
    );
  }
  return {
    paint,
    selection: () => selected,
    select(lane, ms) {
      const index = trace.rows[lane].findIndex(([a, b]) => a <= ms && ms < b);
      selected = index < 0 ? null : { lane, index };
    },
  };
}
