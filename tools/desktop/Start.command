#!/bin/sh
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 24 is required. Install Node.js or run node office/cli.mjs in a terminal with Node.js available."
  echo "需要 Node.js 24。也可以在已配置 Node.js 的终端中运行 node office/cli.mjs。"
  printf 'Press Return to close. '
  read -r answer
  exit 1
fi
echo "Open the printed URL in your browser. Keep this window open. Press Ctrl+C to stop."
echo "在浏览器打开下方网址，保持窗口开启。按 Ctrl+C 停止。"
exec node office/cli.mjs
