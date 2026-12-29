#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 24 is required. Try running sh Start.command in a terminal with Node.js available."
  echo "需要 Node.js 24。也可以在已配置 Node.js 的终端中运行 sh Start.command。"
  printf 'Press Return to close. '
  read -r answer
  exit 1
fi
echo "Keep this terminal open. If the office doesn't open, visit the printed URL. Press Ctrl+C to stop."
echo "保持终端开启。如办公室未自动打开，请访问下方网址。按 Ctrl+C 停止。"
exec node cli.mjs --open --data .data
