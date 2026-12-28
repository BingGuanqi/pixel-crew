import { avatar } from "./art.js";
let ctx, s;
function r(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}
function random() {
  return (s = (s * 16807) % 2147483647) / 2147483647;
}
function box(x, y, w, h, c, d = 1) {
  r(x + d, y, w - d * 2, h, c);
  r(x, y + d, w, h - d * 2, c);
}
function frame(x, y, w, h, c, b = "#513343", d = 2) {
  box(x, y, w, h, b, d);
  box(x + 2, y + 2, w - 4, h - 4, c, 1);
}
function shadow(x, y, w) {
  box(x - w / 2, y, w, 8, "#8b484432", 4);
  box(x - w / 2 + 5, y + 1, w - 10, 5, "#9f5b4633", 2);
}
const dark = "#523447",
  gold = "#ffca69",
  paper = "#fff3d7",
  wood = "#bd6844",
  rim = "#803e36",
  light = "#ffcf89";
function pot(x, y, k = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  shadow(0, -4, 24);
  for (let [a, b] of [
    [-10, -24],
    [5, -30],
    [-6, -35],
    [1, -23],
    [-11, -18],
    [8, -18],
  ]) {
    box(a, b, 10, 11, "#34584a", 2);
    box(a + 1, b + 1, 8, 8, "#45874b", 2);
    r(a + 2, b + 1, 5, 3, "#95c955");
    r(a + 4, b + 8, 2, -b - 15, "#376443");
  }
  frame(-8, -14, 17, 15, "#e27e50", rim);
  r(-5, -12, 3, 10, "#ffbd71");
  r(-9, -14, 19, 3, rim);
  r(-8, -13, 17, 2, "#ffd38b");
  ctx.restore();
}
function shelf(x, y) {
  shadow(x + 18, y + 45, 49);
  frame(x, y, 38, 50, "#904839", rim);
  for (let n = 0; n < 3; n++) {
    let h = y + 14 + n * 15;
    for (let j = 0; j < 6; j++) {
      let a = x + 4 + j * 5,
        t = Math.floor(7 + random() * 6);
      r(
        a,
        h - t,
        4,
        t,
        ["#da7157", "#608cad", "#87aa6a", "#ffca74", "#9a7bb5", "#fff1bf"][
          Math.floor(random() * 6)
        ],
      );
      r(a, h - t + 2, 4, 1, paper);
    }
    r(x + 2, h, 34, 3, wood);
    r(x + 2, h, 34, 1, light);
  }
  r(x - 1, y - 1, 40, 3, rim);
  r(x, y, 38, 2, light);
}
function windowView(x, w) {
  frame(x, 2, w, 61, "#96ddff", "#93524a");
  const g = ctx.createLinearGradient(0, 4, 0, 61);
  g.addColorStop(0, "#68baf4");
  g.addColorStop(0.6, "#b2e4ff");
  g.addColorStop(1, "#fff5de");
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 3, 4, w - 6, 55);
  ctx.clip();
  r(x, 4, w, 56, g);
  for (let j = 0; j < 5; j++) {
    let a = x + Math.floor(random() * w),
      b = 12 + Math.floor(random() * 20);
    for (let [u, v, p, h] of [
      [-19, 0, 42, 4],
      [-12, -4, 25, 6],
      [-5, -8, 11, 8],
      [7, -2, 11, 5],
    ])
      box(a + u, b + v, p, h, "#fffaf0", 2);
  }
  for (let n = 0; n < 2; n++)
    for (let i = x; i < x + w; i += 11 + Math.floor(random() * 11)) {
      let y = 28 + Math.floor(random() * 23) + n * 8;
      r(i, y, 15, 41, n ? "#739ccc" : "#9ebee1");
      r(i + 10, y, 5, 41, n ? "#6689be" : "#87afd8");
      r(i + 3, y - 3, 6, 3, "#91acce");
      for (let a = 2; a < 13; a += 4)
        for (let b = y + 2; b < 59; b += 5)
          r(i + a, b, 2, 3, random() > 0.7 ? "#fff1c7" : "#bbdbf5");
    }
  for (let i = x + 25; i < x + w; i += 67) {
    for (let k = 0; k < 50; k++) {
      r(i - k, 6 + k, 13, 1, "#ffffff43");
      r(i + 16 - k, 6 + k, 4, 1, "#ffffff42");
    }
  }
  ctx.restore();
  for (let a = x; a <= x + w - 3; a += 40) {
    r(a, 3, 4, 56, "#8d5247");
    r(a + 1, 3, 2, 56, "#ffc886");
  }
  r(x, 15, w, 3, "#a1604c");
  r(x, 15, w, 1, light);
  r(x, 58, w, 5, "#965042");
  r(x - 2, 58, w + 4, 3, light);
  r(x, 4, w, 3, "#4668ac45");
}
function lamp(x) {
  r(x, 0, 2, 14, dark);
  r(x - 2, 11, 6, 4, dark);
  box(x - 9, 17, 20, 7, dark, 1);
  box(x - 7, 14, 16, 7, dark, 2);
  box(x - 7, 18, 16, 5, gold);
  r(x - 5, 16, 12, 4, "#fc9941");
  r(x - 7, 21, 16, 2, "#fff8b7");
  box(x - 3, 24, 8, 3, "#fff5cb");
}
function couch(x, y) {
  shadow(x, y + 23, 74);
  frame(x - 33, y, 66, 29, "#467586");
  for (let i = 0; i < 3; i++) {
    const a = x - 28 + i * 19;
    frame(a, y + 1, 20, 17, "#67a8ab", "#3c5868");
    r(a + 3, y + 3, 15, 2, "#99d2bf");
    frame(a, y + 16, 20, 9, "#5e9a9c", "#3c5868");
  }
  for (let a of [x - 34, x + 26]) frame(a, y + 10, 9, 19, "#83bfaf", "#3c5868");
  frame(x - 23, y + 9, 12, 11, "#ffbe57", rim);
}
export function room(canvas, n) {
  const boss = n === 4,
    w = (canvas.width = boss ? 140 : 256),
    h = (canvas.height = boss ? 260 : 130);
  ctx = canvas.getContext("2d");
  s = 396 + n * 817;
  const [wall, trim, rug] = [
    ["#a3dbcb", "#36796d", "#70baa6"],
    ["#a6ceee", "#41669a", "#7eabda"],
    ["#ffc0a9", "#ab5750", "#ed917a"],
    ["#d3bcf8", "#72539b", "#aa88d3"],
    ["#f5c27e", "#7f4338", "#ba5654"],
  ][n];
  r(0, 0, w, h, wall);
  for (let x = 0; x < w; x += 10) {
    r(x, 0, 1, 60, "#ffffff47");
    r(x + 1, 0, 1, 60, "#63243515");
  }
  for (let y = 52; y < h; y += 10) {
    r(0, y, w, 10, "#c7865d");
    for (let x = -Math.floor(random() * 41); x < w; x += 42) {
      r(
        x,
        y + 1,
        41,
        9,
        ["#f8cb91", "#f6c188", "#f4bc81"][Math.floor(random() * 3)],
      );
      r(x, y + 1, 41, 1, "#ffda9e");
      r(x + 9, y + 5, 12, 1, "#bb64352a");
    }
  }
  r(0, 47, w, 6, rim);
  r(0, 48, w, 3, wood);
  ctx.save();
  ctx.translate(boss ? 9 : 131, -3);
  ctx.scale(1, 0.79);
  windowView(0, boss ? 122 : 106);
  ctx.restore();
  for (let i = 0; i < 40; i++)
    r((boss ? 15 : 142) - i * 0.6, 53 + i, 56, 1, "#fff9b640");
  r(0, 0, w, 3, rim);
  r(0, 2, w, 1, light);
  if (boss) {
    lamp(15);
    lamp(124);
    for (const [k, c] of [
      [0, trim],
      [2, "#ffda8a"],
      [4, rug],
      [7, "#ffb967"],
      [8, rug],
    ])
      box(9 + k, 73 + k, 122 - 2 * k, 130 - 2 * k, c, 5);
    for (let i = 0; i < 13; i++) r(17 + i * 8, 203, 4, 3, light);
    pot(16, 85, 0.95);
    pot(124, 85, 0.95);
    couch(70, 219);
    pot(15, 246, 0.82);
    pot(125, 246, 0.82);
  } else {
    lamp(122);
    lamp(240);
    ctx.save();
    ctx.translate(-3, 27);
    ctx.scale(0.68, 0.68);
    shelf(0, 0);
    ctx.restore();
    pot(246, 68, 0.72);
    frame(23, 69, 210, 47, rug, trim, 5);
    for (let i = 0; i < 2; i++) {
      r(30, 73 + i * 38, 196, 1, "#ffffff80");
      r(28 + i * 199, 75, 1, 35, "#ffffff80");
    }
    for (let i = 0; i < 7; i++) r(32 + i * 31, 94, 10, 2, "#ffffff45");
  }
}
function mug(x, y) {
  r(x + 6, y + 1, 3, 4, dark);
  frame(x, y, 8, 8, paper, dark, 1);
  r(x + 2, y + 1, 4, 2, "#885543");
}
export function desk(canvas, index, active, phase, boss = false) {
  canvas.width = 106;
  canvas.height = 81;
  ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const a = document.createElement("canvas");
  avatar(a, boss ? 8 : index, false);
  const b = boss ? 5 : 0;
  shadow(53, 69, 96 + b);
  frame(31, 21 - b, 44, 38, boss ? "#8c3645" : "#66678a", dark, 5);
  box(36, 24 - b, 34, 28, boss ? "#af4854" : "#8586a7", 3);
  const y = active ? Math.round(Math.sin(phase) * 1.4) : 0;
  ctx.drawImage(
    a,
    boss ? 22 : 29,
    boss ? 0 : 7 + y,
    boss ? 62 : 48,
    boss ? 55 : 44,
  );
  frame(14 - b, 52, 78 + b * 2, 22, boss ? "#945039" : "#9f593e", dark);
  r(20 - b, 62, 66 + b * 2, 12, dark);
  r(22 - b, 64, 62 + b * 2, 10, "#c27d55");
  frame(17 - b, 57, 72 + b * 2, 13, "#c6774a", rim);
  r(20 - b, 60, 66 + b * 2, 2, "#eea557");
  r(48, 63, 10, 2, gold);
  frame(11 - b, 43, 84 + b * 2, 16, "#de8953", dark);
  r(13 - b, 45, 80 + b * 2, 9, "#ffc680");
  r(14 - b, 45, 77 + b * 2, 2, "#ffedb0");
  r(13 - b, 53, 80 + b * 2, 1, "#ffdb90");
  if (boss) {
    frame(34, 46, 38, 8, "#587972", "#685044");
    r(48, 47, 14, 5, paper);
    r(50, 49, 8, 1, "#c8b9bb");
    frame(17, 33, 6, 17, "#ffbd35", rim);
    r(18, 29, 3, 6, rim);
    frame(11, 24, 16, 10, "#659b78");
    r(11, 32, 16, 2, "#ffe883");
    mug(78, 43);
  } else {
    r(37, 50, 35, 3, wood);
    frame(40, 35, 30, 17, "#605f85", dark);
    r(42, 37, 26, 2, "#a099bb");
    r(52, 43, 6, 4, active ? "#aaffcb" : "#efe7ff");
    r(53, 42, 4, 6, paper);
    r(36, 51, 38, 2, dark);
    mug(76, 44);
    const col = [
      "#ff916a",
      "#52b58b",
      "#e66c46",
      "#de6793",
      "#4678bf",
      "#8264be",
    ][index % 6];
    if (index % 2 === 1) pot(26, 50, 0.45);
    else {
      r(19, 46, 15, 5, rim);
      r(19, 46, 14, 3, col);
      r(20, 43, 13, 3, paper);
      r(21, 44, 8, 1, "#c9bdd2");
    }
  }
}
