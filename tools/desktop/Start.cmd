@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 24 is required. Install it and reopen this file.
  pause
  popd
  exit /b 1
)
echo Open the printed URL in your browser. Keep this window open. Press Ctrl+C to stop.
node.exe office\cli.mjs
if errorlevel 1 (
  pause
  popd
  exit /b 1
)
popd
