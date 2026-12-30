@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 24+ or 22.x from 22.13.0 is required. Install it and reopen this file.
  pause
  popd
  exit /b 1
)
echo Keep this window open. If the office doesn't open, visit the printed URL. Press Ctrl+C to stop.
node.exe cli.mjs --open --data .data
if errorlevel 1 (
  pause
  popd
  exit /b 1
)
popd
