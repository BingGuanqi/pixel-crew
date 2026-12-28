const colors = [
  "#bb7950",
  "#57d787",
  "#ff983c",
  "#f698bb",
  "#64affc",
  "#baa0fe",
  "#fcf5de",
  "#78e0d7",
  "#ffcd70",
];
const shade = [
  "#904932",
  "#26ab66",
  "#e86524",
  "#e66097",
  "#4376d6",
  "#8965de",
  "#dbad78",
  "#459eaf",
  "#d88738",
];
const ink = "#30243c";
let ctx, seed;
function r(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
}
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
function box(x, y, w, h, c, d = 1) {
  r(x + d, y, w - 2 * d, h, c);
  r(x, y + d, w, h - 2 * d, c);
}
function star(x, y, c) {
  r(x - 2, y, 5, 1, c);
  r(x, y - 2, 1, 5, c);
}
export function avatar(canvas, i, live = false, f = 0) {
  canvas.width = 48;
  canvas.height = 44;
  ctx = canvas.getContext("2d");
  const c = colors[i],
    s = shade[i],
    w = "#fff9e8";
  let y = live ? Math.round(Math.sin(f) * 1.2) : 0;
  ctx.translate(0, y);
  for (const x of [12, 26]) {
    box(x, 35, 10, 7, ink, 2);
    box(x + 2, 36, 6, 4, s);
  }
  box(11, 25, 26, 14, ink, 3);
  box(13, 26, 22, 11, c, 2);
  box(17, 30, 14, 7, w, 2);
  for (let x of [8, 29]) {
    if (i === 0 || i === 5 || i === 6 || i === 8) {
      box(x, 10, 11, 11, ink, 3);
      box(x + 2, 12, 7, 7, c, 2);
      r(x + 4, 14, 4, 4, s);
    }
    if (i === 2 || i === 7) {
      for (let k = 0; k < 12; k++) {
        let a = x === 8 ? x : x + 10 - k;
        r(a, 8 + k, k + 2, 1, ink);
        if (k >= 3) r(a + 2, 8 + k, k - 2, 1, c);
        if (k >= 6) r(a + 3, 8 + k, k - 5, 1, "#ffb6a0");
      }
    }
    if (i === 3) {
      box(x + 1, 1, 9, 20, ink, 3);
      box(x + 3, 3, 5, 17, c);
      r(x + 4, 6, 3, 10, "#ffdfdf");
    }
  }
  if (i === 1) {
    r(23, 6, 2, 9, ink);
    for (let n = 0; n < 2; n++) {
      let x = 12 + n * 12;
      box(x, 2 - n, 12, 8, ink, 2);
      box(x + 2, 4 - n, 8, 4, "#7fe440");
      r(x + 3, 4 - n, 4, 1, "#d2ff70");
    }
  }
  if (i === 4) {
    box(20, 7, 9, 8, ink, 2);
    box(22, 9, 5, 6, c);
  }
  box(7, 13, 34, 19, ink, 5);
  box(10, 11, 28, 22, ink, 4);
  box(9, 15, 30, 15, s, 3);
  box(12, 13, 24, 18, s, 2);
  box(10, 15, 28, 14, c, 3);
  box(13, 13, 22, 16, c, 2);
  if (i === 2) for (let x of [19, 23, 27]) r(x, 13, 2, 4, s);
  if (i === 4 || i === 0 || i === 1) box(12, 18, 24, 12, w, 4);
  else box(18, 23, 12, 7, w, 2);
  if (i === 1) {
    r(14, 15, 5, 2, "#adffbc");
  }
  for (let x of [16, 29]) {
    box(x, 21, 3, 5, ink);
    r(x, 21, 3, 1, ink);
    r(x, 22, 1, 1, "white");
    r(x - 2, 26, 4, 2, "#ff9289");
  }
  if (i === 4) box(21, 25, 6, 3, "orange");
  else {
    r(22, 25, 4, 2, ink);
    r(23, 27, 2, 1, ink);
  }
  if (i === 5 || i === 8) {
    for (let x of [13, 26]) {
      box(x, 19, 10, 9, ink, 2);
      box(x + 1, 20, 8, 7, w, 1);
      r(x + 4, 22, 2, 4, ink);
    }
    r(22, 21, 5, 2, ink);
  }
  if (i === 8) {
    for (let i = 0; i < 3; i++) {
      r(15 + 7 * i, 3, 4, 7, ink);
      r(16 + 7 * i, 4, 2, 7, "#ffe565");
    }
    r(15, 8, 18, 6, ink);
    r(16, 8, 16, 4, "#ffc234");
    r(23, 8, 3, 3, "#f06143");
    r(16, 33, 16, 7, ink);
    r(23, 33, 3, 7, "#e74052");
  }
  if (live) {
    box(20, 31, 23, 12, ink);
    r(22, 33, 19, 8, "#8b88ac");
    r(23, 33, 17, 1, "#dedbed");
    star(31, 37, w);
    r(12, 40, 10, 3, ink);
    r(13, 40, 8, 1, "#dedbed");
    box(12, 33, 7, 6, ink);
    box(13, 34, 5, 4, c);
  }
}
