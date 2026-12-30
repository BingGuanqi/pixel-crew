---
name: pixel-crew-replay
description: Measure time waiting on a single tool request, peak concurrency and overlap in a selected Codex CLI or Claude Code JSONL session or Pixel Crew Tool Replay SVG. Use for a local tool timing report, summary card or pixel office animation for a README.
---

# Pixel Crew Replay

Use Node.js 24 and the bundled script directly. Resolve `scripts/replay.mjs` relative to this file. No package install or network access is needed.

- For the recorded public example, run `node "<skill>/scripts/replay.mjs" --example`. Label it as a public recording.
- For one user-selected session or replay, run `node "<skill>/scripts/replay.mjs" "<file>"`. If the input is unclear, ask for the file. Never search unrelated sessions or load the raw transcript into chat. The script reads the file locally and prints only timing statistics and fixed labels. Use a tool invocation that passes the path as a single literal argument.
- For a static summary or README card, add `--card` before the input. This saves `pixel-crew-waits.svg` with fixed group names and aggregate timings. It omits individual intervals and cannot be replayed.
- For an animation use `--animate` instead. This saves `pixel-crew-motion.svg` and embeds every matched group and relative interval. Run either export in the user's chosen output directory. Add `--zh` for Chinese labels. Neither mode overwrites files. Link the local graphic. Keep the log private and leave publication to the user unless explicitly requested.

Use the reported milliseconds directly. Explain the longest individual wait and overlap. For questions about where time went, distinguish the longest call from the group with the most time alone.

- `aloneMs` counts time with exactly one matched call pending, even when overlapping calls share a group. Group totals for this measure add up. `longestWait.aloneMs` covers only that call. Report ties as ties.
- `overlapMs` counts time with two or more calls pending once. Group `coveredMs` can overlap. `gapMs` is time without a matched request in the window, which need not be idle time.
- Mention excluded records. Waiting includes queue and logging delays and failed results. These numbers cannot prove execution time, blocking, time saved or success. On errors suggest a next step without quoting the input.

The reader accepts a single original session up to 32 MiB and 2,000 tool requests, or a Pixel Crew SVG with replay metadata. A still image has no replay data.
