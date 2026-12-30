import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = process.argv[2];
const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const css = read(new URL("kit.css", import.meta.url));
const tools = {
  review: "../tour/build.mjs",
  trace: "../trace/build.mjs",
  replay: "../replay/build.mjs",
  compare: "../build-compare.mjs",
  actions: "../actions/build.mjs",
};
const back = `<div class="kit-back">
  <a href="../START-HERE.html#en" lang="en">← Toolkit</a>
  <a href="../START-HERE.html#zh" lang="zh">← 工具箱</a>
</div>`;

mkdirSync(join(root, "tools"), { recursive: true });
for (const [name, builder] of Object.entries(tools)) {
  const path = join(root, "tools", name + ".html");
  execFileSync(process.execPath, [
    fileURLToPath(new URL(builder, import.meta.url)),
    path,
  ]);
  const page = read(path)
    .replace('<html lang="en">', '<html lang="en" data-desktop>')
    .replace(
      "</head>",
      `<style>
      .kit-back { padding: 6px 16px; background: #242044; text-align: left; }
      .kit-back a { display:inline-block; padding: 4px 8px; color: #92f5d8; font: 600 14px/1.5 system-ui, sans-serif; }
      html:lang(zh) .kit-back [lang=en], html:not(:lang(zh)) .kit-back [lang=zh] {display:none}
    </style></head>`,
    )
    .replace("<body>", "<body>" + back);
  if (!page.includes("data-desktop>") || !page.includes(back))
    throw Error("Unexpected tool markup in " + name);
  writeFileSync(path, page);
}

function launcher(lang) {
  const t = (en, zh) => (lang === "zh" ? zh : en);
  const cards = [
    [
      "trace",
      "a",
      t("Trace tool calls", "看工具调用"),
      t(
        "Open a Codex or Claude Code JSONL log.",
        "打开 Codex 或 Claude Code 的 JSONL 日志。",
      ),
    ],
    [
      "replay",
      "b",
      t("Compare deliveries", "对比两次交付"),
      t(
        "Replay one or two anonymous Markdown receipts.",
        "导入一到两份匿名 Markdown 回执，回看协作过程。",
      ),
    ],
    [
      "compare",
      "lead",
      t("Compare manifests", "核对项目变更"),
      t(
        "See what changed between two package.json files.",
        "比较两份 package.json 中的脚本与依赖。",
      ),
    ],
    [
      "actions",
      "boss",
      "GitHub Actions",
      t(
        "Check public runs. Only queries go online.",
        "查询公开仓库的运行情况，查询时才联网。",
      ),
    ],
  ];
  return `<section class="kit">
    <div class="kit-feature">
      <div>
        <b>${t("OFFLINE · 15 SECONDS", "离线实录 · 15 秒")}</b>
        <h1>${t("Take the boss’s seat", "今天你当老板")}</h1>
        <p>${t("Watch two reviewers work in parallel. Inspect the handoff and decide if it’s ready.", "看两位审查员并行工作，检查组长的交付，再决定是否验收。")}</p>
        <a data-tool="review" href="tools/review.html#${lang}">▶  ${t("Play a real handoff", "回看真实工单")}</a>
      </div>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcset="office/docs/shift-${lang}-still.svg">
        <img src="office/docs/shift-${lang}.svg" alt="${t("Two reviewers at their desks", "两名审查员的工作台")}">
      </picture>
    </div>
    <h2>${t("Browser tools", "浏览器工具")} <small>${t("No Node.js required", "无需安装 Node.js")}</small></h2>
    <div class="kit-cards">
      ${cards
        .map(
          ([
            name,
            icon,
            title,
            text,
          ]) => `<a data-tool="${name}" href="tools/${name}.html#${lang}">
        <img alt="" width="36" height="36" src="office/docs/qa-${icon}.png">
        <span><strong>${title}</strong>${name === "actions" ? ` <em>${t("Online", "联网")}</em>` : ""}<small>${text}</small></span>
      </a>`,
        )
        .join("\n")}
    </div>
    <h2>${t("Run the full office", "启动完整办公室")} <small>Node.js 22.13+ (22.x) / 24+</small></h2>
  </section>`;
}

const locales = new Set();
const guide = read(0)
  .replace("</head>", () => `<style>${css}</style></head>`)
  .replace(
    /<section class="hero" data-kit-hero="(zh|en)">[\s\S]*?<\/section>/g,
    (_, lang) => {
      locales.add(lang);
      return launcher(lang);
    },
  );
if (locales.size !== 2) throw Error("Missing localized guide section");
writeFileSync(join(root, "START-HERE.html"), guide);
