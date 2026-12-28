import { desk } from "./office.js";

// Draw the employee and notification on the same pixel grid as the office.
export function station(canvas, employee, busy) {
  const c = canvas.getContext("2d"),
    sprite = document.createElement("canvas");
  canvas.width = 202;
  canvas.height = 137;
  c.imageSmoothingEnabled = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let hit = -Infinity,
    last = 0,
    timer;
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const star = (x, y, k, col) => {
    rect(x - k, y, k * 2 + 1, 1, col);
    rect(x, y - k, 1, k * 2 + 1, col);
  };
  function draw(t) {
    const delta = t - hit,
      anim = !reduce.matches && delta < 790;
    if (!canvas.isConnected || !canvas.closest("dialog[open]")) return;
    timer = requestAnimationFrame(draw);
    if (document.hidden || (!anim && t - last < 150)) return;
    last = t;
    const time = reduce.matches ? 0 : t / 900;
    const g = c.createLinearGradient(0, 0, 0, 110);
    g.addColorStop(0, "#37356c");
    g.addColorStop(0.62, "#996fb4");
    g.addColorStop(1, "#f9a493");
    rect(0, 0, 202, 137, g);
    for (let i = 1; i < 43; i++)
      star(
        (i * 71) % 202,
        (i * 13) % 74,
        Math.sin(time + i) > 0.87 ? 1 : 0,
        "#fff5d8",
      );
    for (let i = -10; i <= 10; i++) {
      const d = Math.floor(Math.sqrt(100 - i * i));
      rect(32 - d, 25 + i, d * 2, 1, "#ffe79d");
      if (i < 6) rect(38 - d, 22 + i, d * 2, 1, "#624f90");
    }
    for (let i = 0; i < 22; i++) {
      const x = i * 10,
        y = 55 + ((i * 47) % 36);
      rect(x, y, 10, 60, i % 2 ? "#514676" : "#625384");
      if (i % 4 === 0) rect(x + 5, y - 7, 1, 8, "#514676");
      for (let k = 0; k < 8; k++)
        rect(
          x + 2 + 4 * (k % 2),
          y + 3 + Math.floor(k / 2) * 6,
          2,
          3,
          (i + k) % 3 ? "#ffd79a" : "#897ab0",
        );
    }
    rect(0, 93, 202, 44, "#312c51");
    for (const x of [0, 54, 145, 198]) {
      rect(x, 0, 4, 96, "#282741");
      rect(x, 0, 1, 96, "#8973a4");
    }
    rect(0, 47, 202, 3, "#302c50");
    rect(0, 92, 202, 5, "#493756");
    rect(0, 92, 202, 1, "#f9b99c");
    for (let y = 102; y < 138; y += 8) {
      rect(0, y, 202, 1, "#514062");
      for (let i = 0; i < 5; i++)
        rect((y * 6 + i * 47) % 202, y, 1, 8, "#514062");
    }
    rect(31, 109, 140, 23, "#65559c");
    rect(34, 111, 134, 18, "#463d75");
    const u = Math.max(0, Math.min(1, (delta - 230) / 420)),
      b = anim ? Math.sin(u * Math.PI) : 0;
    desk(sprite, employee.avatar, busy(), time * 4, false);
    c.drawImage(
      sprite,
      0,
      0,
      106,
      43,
      48 - Math.round(5 * b),
      42 - Math.round(12 * b),
      106,
      43,
    );
    c.drawImage(sprite, 0, 43, 106, 38, 48, 85, 106, 38);
    if (anim && delta >= 216 && delta < 640) {
      for (let i = 0; i < 9; i++) {
        const a = (i * 2 * Math.PI) / 9;
        star(
          106 + Math.cos(a) * (14 + 32 * u),
          58 + Math.sin(a) * (9 + 22 * u),
          Math.ceil(3 - 3 * u),
          i % 2 ? "#ffda52" : "#fff7cc",
        );
      }
      rect(130, 14, 4, 12, "#ffe676");
      rect(130, 29, 4, 4, "#ffe676");
    }
  }
  timer = requestAnimationFrame(draw);
  return {
    snap() {
      hit = performance.now();
    },
    stop() {
      cancelAnimationFrame(timer);
    },
  };
}
