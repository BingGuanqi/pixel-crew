// The release builder inlines the parser, renderer and precomputed desk
// artwork here. The distributed command needs only Node.js built-ins.
import { open, writeFile, stat } from "node:fs/promises";
// This file is a build input. Run the standalone command from pack.mjs.
const args = process.argv.slice(2);
const english = !args.includes("--zh");
const say = (en, cn) => (english ? en : cn);
const help = say(
  "pixel-crew-motion [--zh] [--inspect] FILE.jsonl|FILE.svg\nWrites pixel-crew-motion.svg here without overwriting. The graphic includes all matched tool groups and relative times. --inspect lists those intervals without writing.",
  "pixel-crew-motion [--zh] [--inspect] FILE.jsonl|FILE.svg\n在当前目录创建 pixel-crew-motion.svg，不覆盖已有文件。图片包含全部匹配的工具分组和相对时间。用 --inspect 查看明细，不生成文件。",
);
const failures = {
  size: say("File exceeds 32 MiB.", "文件超过 32 MiB。"),
  many: say("More than 2,000 requests.", "请求超过 2,000 次。"),
  mixed: say(
    "Choose one session from one provider.",
    "请使用同一模型通道的一份会话。",
  ),
  duplicate: say(
    "Repeated request IDs. Choose one original session.",
    "请求编号重复，请选择一份原始会话。",
  ),
  invalid: say("Cannot parse this JSONL.", "无法解析这份 JSONL。"),
  card: say(
    "Use an original replay or animated SVG.",
    "请使用可回放 SVG 或动画 SVG 原图。",
  ),
  empty: say("No supported tool requests.", "未找到支持的工具请求。"),
  unpaired: say(
    "No request and result pairs with usable times.",
    "没有匹配并且时间可用的请求和结果。",
  ),
  read: say(
    "Choose one readable local .jsonl or .svg file.",
    "请选择一个可读的本地 .jsonl 或 .svg 文件。",
  ),
};
function fail(message) {
  process.exitCode = 1;
  console.error(message);
}
async function load(path) {
  if (!(await stat(path)).isFile()) return { error: "read" };
  const file = await open(path, "r");
  try {
    const info = await file.stat();
    if (!info.isFile()) return { error: "read" };
    if (info.size > maxBytes) return { error: "size" };
    // Bound the read even if the source keeps growing.
    const buffer = Buffer.alloc(info.size);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(
        buffer,
        offset,
        buffer.length - offset,
        null,
      );
      if (!bytesRead) return { error: "read" };
      offset += bytesRead;
    }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    return /\.svg$/i.test(path) ? parseReplay(text.trim()) : parseLog(text);
  } finally {
    await file.close();
  }
}
async function main() {
  if (args.includes("--help") || args.includes("-h")) return console.log(help);
  const paths = args.filter((v) => v !== "--zh" && v !== "--inspect");
  if (
    paths.length !== 1 ||
    paths[0].startsWith("-") ||
    !/[.](jsonl|svg)$/i.test(paths[0])
  )
    return fail(help);
  const data = await load(paths[0]).catch(() => ({ error: "read" }));
  if (data.error) return fail(failures[data.error]);
  const image = motionCard(data, artwork, english);
  if (args.includes("--inspect")) {
    console.log(image.alt);
    console.log(say("Group / start ms / end ms", "分组 / 开始毫秒 / 结束毫秒"));
    const labels = motionGroups(english);
    for (const { g, a, b } of data.spans) console.log(labels[g], a, b);
    return;
  }
  try {
    await writeFile(motionFile, image.svg, { flag: "wx", mode: 0o600 });
  } catch (e) {
    return fail(
      e.code === "EEXIST"
        ? say(
            "pixel-crew-motion.svg already exists. Move it or choose another directory.",
            "pixel-crew-motion.svg 已存在。请移动它或更换目录。",
          )
        : say(
            "Cannot write pixel-crew-motion.svg. Check the directory and disk space.",
            "无法写入 pixel-crew-motion.svg。请检查目录和磁盘空间。",
          ),
    );
  }
  console.error(
    say(
      "Saved pixel-crew-motion.svg. It includes all matched tool groups and relative times. Review with --inspect before sharing. Never share the session log.",
      "已保存 pixel-crew-motion.svg，包含全部匹配的工具分组和相对时间。分享前请用 --inspect 核对，切勿分享原始会话。",
    ),
  );
  console.log(image.md);
}
await main();
