---
name: pixel-crew-replay
description: Measure tool waits, peak concurrency and overlap in a selected Codex CLI or Claude Code JSONL session or Pixel Crew Tool Replay SVG. Use for a local tool timing report or a pixel office animation for a README.
---

# Pixel Crew Replay

Use Node.js 24 and the bundled script directly. Resolve `scripts/replay.mjs` relative to this file. No package install or network access is needed.

- For the recorded public example, run `node "<skill>/scripts/replay.mjs" --example`. Label it as a public recording.
- For one user-selected session or replay, run `node "<skill>/scripts/replay.mjs" "<file>"`. If the input is unclear, ask for the file. Never search unrelated sessions or load the raw transcript into chat. The script reads the file locally and prints only timing statistics and fixed labels. Use a tool invocation that passes the path as a single literal argument.
- When the user wants a graphic, run the same command with `--animate` before the input from their chosen output directory. Add `--zh` for Chinese labels. This creates `pixel-crew-motion.svg` without overwriting. Link the local graphic. It embeds all matched tool groups and relative intervals. Keep the log private and leave publication to the user unless explicitly requested.

Explain the longest individual wait and how much time had multiple requests outstanding. Use the returned milliseconds directly. The window spans matched events only. Group coverage merges simultaneous calls in the same group. Group times can overlap. Waiting includes queue and logging delays and failed results. It does not establish execution time, time saved or success. Mention exclusions and report no measurable overlap for zero-duration calls. On an error, use the error category to suggest a next step without quoting the input.

The reader accepts a single original session up to 32 MiB and 2,000 tool requests, or a Pixel Crew SVG with replay metadata. A still image has no replay data.
