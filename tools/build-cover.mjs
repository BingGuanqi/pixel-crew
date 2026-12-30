// Run node tools/build-cover.mjs after npm ci and npx playwright install chromium.
// GitHub displays the full 2:1 preview on phones, but clips the 725px-wide
// topic card to 274px high. Keep the title and desks inside the middle 440px.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 640 },
    deviceScaleFactor: 1,
  });
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><body style="margin:0"><canvas width="1280" height="640"></canvas>',
      });
    if (!["/office.js", "/art.js"].includes(path)) return route.abort();
    return route.fulfill({
      path: fileURLToPath(new URL("../public" + path, import.meta.url)),
      contentType: "text/javascript",
    });
  });
  await page.goto("http://cover.localhost/");
  await page.evaluate(draw);
  await page.screenshot({
    path: fileURLToPath(new URL("../docs/social-preview.png", import.meta.url)),
  });
} finally {
  await browser.close();
}

async function draw() {
  const { desk } = await import("/office.js");
  const c = document.querySelector("canvas").getContext("2d");
  c.imageSmoothingEnabled = false;
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  let seed = 251;
  const rnd = (n) => {
    seed = (seed * 16807) % 2147483647;
    return Math.floor((seed / 2147483647) * n);
  };
  for (let j = 0; j < 21; j++)
    rect(
      0,
      j * 24,
      1280,
      24,
      "rgb(" + (23 + 3 * j) + "," + (20 + 2 * j) + "," + (60 + 6 * j) + ")",
    );
  for (let j = 0; j < 140; j++) {
    const x = rnd(320) * 4,
      y = rnd(95) * 4;
    if (x > 140 && x < 1140 && y > 50 && y < 310) continue;
    rect(x, y, 4, 4, "#918bdc");
  }
  for (const [x, y] of [
    [104, 128],
    [1176, 196],
    [174, 264],
    [1102, 74],
    [340, 42],
    [1096, 288],
    [48, 291],
  ]) {
    rect(x - 12, y, 28, 4, "#ffc663");
    rect(x, y - 12, 4, 28, "#ffc663");
    rect(x - 4, y - 4, 12, 12, "#fff6ae");
  }
  for (let i = 0; i < 2; i++) {
    for (let x = 0; x < 1280;) {
      const w = (9 + rnd(11)) * 4,
        y = (i ? 412 : 368) - rnd(10) * 4;
      rect(x, y, w, 500 - y, i ? "#302964" : "#4d4896");
      if (rnd(3) === 0 && (x < 275 || x > 970 || y > 345)) {
        rect(x + 8, y - 16, w - 16, 16, i ? "#302964" : "#4d4896");
        rect(x + 16, y - 40, 4, 24, "#7f79bf");
        rect(x + 14, y - 44, 8, 8, "#f499ad");
      }
      for (let k = x + 8; k < x + w - 6; k += 16)
        for (let j = y + 8; j < 480; j += 20)
          if (rnd(3)) rect(k, j, 8, 8, rnd(3) ? "#7670ce" : "#ffd39c");
      x += w + 4;
    }
  }
  rect(0, 414, 1280, 226, "#17152e");
  rect(0, 422, 1280, 218, "#685185");
  rect(0, 430, 1280, 210, "#312949");
  for (let y = 462; y < 660; y += 36) {
    rect(0, y, 1280, 4, "#221d38");
    for (let x = rnd(160); x < 1280; x += 189)
      rect(x, y - 32, 4, 32, "#221d38");
  }
  const chars = {
    P: [62, 63, 51, 51, 63, 62, 48, 48],
    i: [3, 0, 3, 3, 3, 3, 3, 3],
    x: [0, 0, 51, 51, 30, 30, 51, 51],
    e: [0, 0, 30, 51, 63, 48, 31, 30],
    l: [6, 6, 6, 6, 6, 6, 7, 3],
    C: [30, 63, 51, 48, 48, 51, 63, 30],
    r: [0, 0, 27, 31, 28, 24, 24, 24],
    w: [0, 0, 99, 99, 107, 127, 62, 54],
    " ": [0],
  };
  const letters = Array.from("Pixel Crew", (k) => [
    chars[k],
    k === " " ? 3 : Math.max(...chars[k]).toString(2).length,
  ]);
  const px = 15;
  for (const [dy, col] of [
    [14, "#15112d"],
    [8, "#9a78e0"],
    [0, "#fffbea"],
  ]) {
    let x = Math.round(
      640 - ((letters.reduce((n, [, w]) => n + w + 1, 0) - 1) * px) / 2,
    );
    for (const [rows, w] of letters) {
      rows.forEach((n, j) => {
        for (let k = 0; k < w; k++)
          if (n & (1 << (w - 1 - k)))
            rect(x + k * px, 108 + dy + j * px, px, px, col);
      });
      x += (w + 1) * px;
    }
  }
  c.fillStyle = "#aaf9db";
  c.textAlign = "center";
  c.font = "bold 44px Helvetica Neue, Arial, sans-serif";
  c.fillText("Your local office for AI agents", 640, 291);
  // The team lead dispatches tasks to the two side desks.
  for (const dir of [-1, 1]) {
    for (const offset of [184, 210]) {
      for (let k = -3; k <= 3; k++) {
        const x = 640 + dir * (offset - 6 * Math.abs(k));
        rect(x - 10, 385 + 6 * k, 20, 14, "#30244c");
      }
      for (let k = -3; k <= 3; k++) {
        const x = 640 + dir * (offset - 6 * Math.abs(k));
        rect(x - 6, 389 + 6 * k, 12, 6, offset === 184 ? "#ffc563" : "#fff8bc");
      }
    }
  }
  const z = 3;
  for (const [x, i] of [
    [236, 2],
    [1044, 5],
    [640, 8],
  ]) {
    const a = document.createElement("canvas");
    desk(a, i, true, 0, i === 8);
    c.drawImage(a, x - (a.width * z) / 2, 300, a.width * z, a.height * z);
  }
}
