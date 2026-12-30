// Only return numeric offsets, fixed category indices and counters. Do not
// expose input strings (even tool names), metadata or parser diagnostics.
export const maxBytes = 32 * 1024 * 1024;
const groups = [
  [
    "exec_command",
    "shell",
    "shell_command",
    "write_stdin",
    "Bash",
    "PowerShell",
  ],
  ["Read", "read_file", "list_dir", "view_image"],
  ["Edit", "Write", "MultiEdit", "NotebookEdit", "apply_patch"],
  ["Grep", "Glob", "WebSearch", "WebFetch", "grep_files", "search_query"],
];
function group(name) {
  const id = groups.findIndex((names) => names.includes(name));
  return id < 0 ? 4 : id;
}
function instant(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,9})?(?:Z|[+-]\d\d:\d\d)$/.test(
      value,
    )
  )
    return NaN;
  return Date.parse(value);
}

export async function parseLog(raw, signal, follow = false) {
  if (raw.length > maxBytes) return { error: "size" };
  const pending = new Map(),
    seen = new Set(),
    spans = [];
  let source = 0,
    skipped = 0,
    session,
    error;
  function add(provider, kind, id, output, time, name, sessionId) {
    if (source && source !== provider) {
      error = "mixed";
      return;
    }
    source = provider;
    if (typeof sessionId === "string") {
      if (session && session !== sessionId) {
        error = "mixed";
        return;
      }
      session = sessionId;
    }
    if (typeof id !== "string" || !id || id.length > 512) {
      skipped++;
      return;
    }
    const key = kind + ":" + id;
    if (!output) {
      if (seen.has(key)) {
        error = "duplicate";
        return;
      }
      if (seen.size >= 2000) {
        error = "many";
        return;
      }
      seen.add(key);
      pending.set(key, { time, g: group(name) });
      return;
    }
    const start = pending.get(key);
    pending.delete(key);
    if (
      !start ||
      !Number.isFinite(time) ||
      !Number.isFinite(start.time) ||
      time < start.time
    ) {
      skipped++;
      return;
    }
    spans.push({ g: start.g, a: start.time, b: time });
  }
  // Yield periodically even when the log has many tiny rows.
  let tick = 0,
    partial = false;
  for (let start = 0; start < raw.length;) {
    if (start >= tick) {
      if (start) await new Promise((resolve) => setTimeout(resolve, 0));
      if (signal?.aborted) return null;
      tick = start + 512 * 1024;
    }
    const split = raw.indexOf("\n", start);
    const end = split < 0 ? raw.length : split;
    const row = raw.slice(start, end);
    start = end + 1;
    if (!row.trim()) continue;
    let event;
    try {
      event = JSON.parse(row);
    } catch {
      if (follow && split < 0) {
        partial = true;
        break;
      }
      return { error: "invalid" };
    }
    if (!event || typeof event !== "object" || Array.isArray(event))
      return { error: "invalid" };
    if (
      event.type === "session_meta" &&
      typeof event.payload?.id === "string"
    ) {
      if (session && session !== event.payload.id) return { error: "mixed" };
      session = event.payload.id;
    }
    if (event.type === "response_item") {
      const p = event.payload;
      const match = /^(function_call|custom_tool_call)(_output)?$/.exec(
        typeof p?.type === "string" ? p.type : "",
      );
      if (match)
        add(
          1,
          match[1],
          p.call_id,
          !!match[2],
          instant(event.timestamp),
          p.name,
        );
    } else if (
      ["assistant", "user"].includes(event.type) &&
      Array.isArray(event.message?.content)
    ) {
      for (const item of event.message.content) {
        const result = event.type === "user" && item?.type === "tool_result";
        if (result || (event.type === "assistant" && item?.type === "tool_use"))
          add(
            2,
            "tool",
            result ? item.tool_use_id : item.id,
            result,
            instant(event.timestamp),
            item.name,
            event.sessionId,
          );
      }
    }
    if (error) return { error };
  }
  if (follow) {
    // No request IDs, timestamps, source strings or guessed end times.
    const waiting = [0, 0, 0, 0, 0];
    for (const request of pending.values()) waiting[request.g]++;
    return {
      source,
      waiting,
      partial,
      skipped,
      replay: spans.length
        ? summarize(spans, source, skipped + pending.size)
        : null,
    };
  }
  if (!spans.length) return { error: source ? "unpaired" : "empty" };
  return summarize(spans, source, skipped + pending.size);
}

function summarize(spans, source, skipped) {
  spans.sort((a, b) => a.a - b.a || a.b - b.b);
  const origin = spans[0].a;
  for (const span of spans) {
    span.a -= origin;
    span.b -= origin;
  }
  const times = spans
    .flatMap(({ a, b }) => [
      [a, 1],
      [b, -1],
    ])
    .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let active = 0,
    peak = 0,
    at = 0,
    elapsed = 0,
    overlap = 0;
  for (const [time, delta] of times) {
    if (active >= 2) overlap += time - elapsed;
    active += delta;
    if (active > peak) {
      peak = active;
      at = time;
    }
    elapsed = time;
  }
  return {
    source,
    spans,
    skipped,
    elapsed,
    peak,
    at,
    overlap,
  };
}

// A replay card contains a count followed by triples of category, start
// and end. Use only relative offsets. Never serialize an imported object.
const marker = '<metadata id="pixel-crew-tools-v1">';
export function encodeReplay({ spans, skipped }) {
  return (
    marker +
    JSON.stringify([skipped, ...spans.map(({ g, a, b }) => [g, a, b])]) +
    "</metadata>"
  );
}

// Read the bounded numeric block as text. Do not load, insert, render or
// copy any SVG supplied by the reader. All charts are drawn from scratch.
export function parseReplay(text) {
  const invalid = { error: "card" };
  if (
    text.length > 1024 * 1024 ||
    !text.startsWith("<svg ") ||
    !text.endsWith("</svg>")
  )
    return invalid;
  const start = text.indexOf(marker);
  if (start < 0 || start !== text.lastIndexOf(marker)) return invalid;
  const stop = text.indexOf("</metadata>", start);
  if (stop < 0 || stop - start > 100000) return invalid;
  const raw = text.slice(start + marker.length, stop);
  if (!/^\[\d{1,8}(?:,\[[0-4],\d{1,15},\d{1,15}\])+\]$/.test(raw))
    return invalid;
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return invalid;
  }
  if (payload.length > 2001 || payload[1][1] !== 0) return invalid;
  const [skipped, ...rows] = payload;
  const spans = [];
  for (const [g, a, b] of rows) {
    if (a > b) return invalid;
    const previous = spans.at(-1);
    if (previous && (a < previous.a || (a === previous.a && b < previous.b)))
      return invalid;
    spans.push({ g, a, b });
  }
  return summarize(spans, 0, skipped);
}
