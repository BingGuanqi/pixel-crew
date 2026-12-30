// Check before loading APIs that are unavailable on older runtimes.
export function supportsNode(version) {
  const [major, minor] = version.split(".").map(Number);
  return major >= 24 || (major === 22 && minor >= 13);
}

export function requireRuntime() {
  if (supportsNode(process.versions.node)) return;
  console.error(
    [
      "Pixel Crew found Node.js " + process.version,
      "Use Node.js 24+ or 22.x from 22.13.0. Check node --version and reopen Pixel Crew.",
      "请切换到 Node.js 24 及以上版本，或 22.13.0 起的 22.x 版本。",
      "用 node --version 确认版本后重新启动。",
    ].join("\n"),
  );
  process.exit(1);
}
