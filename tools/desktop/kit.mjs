import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { sessionsPage } from "../../lib/sessions.mjs";

const root = process.argv[2];
const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const css = read(new URL("kit.css", import.meta.url));
const tools = {
  review: "../tour/build.mjs",
  sessions: null,
  trace: "../trace/build.mjs",
  issue: "../issue/build.mjs",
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
  let html;
  if (name === "sessions") {
    html = sessionsPage();
  } else {
    execFileSync(process.execPath, [
      fileURLToPath(new URL(builder, import.meta.url)),
      path,
      "--desktop",
    ]);
    html = read(path);
  }
  const page = html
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
      "sessions",
      "lead",
      t("Session office", "会话办公室"),
      t(
        "Watch up to four Codex CLI or Claude Code logs side by side.",
        "同屏查看最多四份 Codex CLI 或 Claude Code 日志。",
      ),
    ],
    [
      "trace",
      "a",
      t("Replay tool calls", "工具回放"),
      t(
        "Turn a JSONL log into an animation for your README.",
        "回看一份 JSONL 日志，导出 README 动画。",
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
      t("Review a project", "验收项目交接单"),
      t(
        "Check one package.json or compare two versions.",
        "核对一份 package.json，或对比两个版本。",
      ),
    ],
    [
      "issue",
      "a",
      t("Plan an issue", "Issue 派单"),
      t(
        "Read a public GitHub issue and draft a task for your team.",
        "读取公开 GitHub Issue，勾选范围后起草任务。",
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
        <span><strong>${title}</strong>${["actions", "issue"].includes(name) ? ` <em>${t("Online", "联网")}</em>` : ""}<small>${text}</small></span>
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
