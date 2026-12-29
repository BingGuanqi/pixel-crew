// Only return fixed field names and positions. Never surface parser errors,
// which can include excerpts from a private scheduler export.
export function planIssue(rows) {
  if (!Array.isArray(rows)) return { kind: "array" };
  const ids = new Map();
  for (const [i, row] of rows.entries()) {
    const item = i + 1;
    if (!row || typeof row !== "object" || Array.isArray(row))
      return { kind: "row", item };
    for (const field of ["id", "title"])
      if (typeof row[field] !== "string" || !row[field].trim())
        return { kind: "required", item, field };
    if (ids.has(row.id))
      return { kind: "duplicate", item, first: ids.get(row.id) };
    ids.set(row.id, item);
    for (const field of ["summary", "status"])
      if (Object.hasOwn(row, field) && typeof row[field] !== "string")
        return { kind: "string", item, field };
    for (const field of ["enabled", "inProgress"])
      if (Object.hasOwn(row, field) && typeof row[field] !== "boolean")
        return { kind: "boolean", item, field };
    for (const field of ["time", "next"]) {
      if (!Object.hasOwn(row, field)) continue;
      const n = row[field];
      if (!Number.isSafeInteger(n) || n < 0 || n >= 8.64e15)
        return { kind: "time", item, field };
    }
  }
}

export function problem(issue, en) {
  const { kind, item, field, first } = issue;
  const at = item ? (en ? `Item ${item} · ` : `第 ${item} 项 · `) : "";
  const messages = {
    large: [
      "Limit the file to 1,000,000 UTF-16 units.",
      "文件长度上限为 100 万个 UTF-16 单元。",
    ],
    json: [
      "Invalid JSON. Check quotes, commas and brackets.",
      "JSON 格式错误，请检查引号、逗号和括号。",
    ],
    unreadable: [
      "Cannot read the file. Check file permissions.",
      "文件不可读，请检查文件权限。",
    ],
    array: [
      "Use a JSON array, even for one plan.",
      "最外层要用数组 [ ]，即使只有一项计划。",
    ],
    row: [
      "Each plan must be a JSON object.",
      "每项计划都需要是一个 JSON 对象。",
    ],
    required: [`${field} needs non-blank text.`, `${field} 需要填写非空文本。`],
    duplicate: [
      `Duplicate id. First used in item ${first}.`,
      `id 与第 ${first} 项重复，请换一个。`,
    ],
    string: [`${field} must be text.`, `${field} 需要是文本。`],
    boolean: [
      `Use true or false for ${field}, without quotes.`,
      `${field} 只能填写 true 或 false，不加引号。`,
    ],
    time: [
      `Use Unix milliseconds for ${field}, or 0 if unknown.`,
      `${field} 需要填写 Unix 毫秒时间戳，未知填 0。`,
    ],
  };
  return at + messages[kind][en ? 0 : 1];
}

export function checkPlans(raw) {
  // File.text() in browsers also strips a leading UTF-8 BOM.
  raw = raw.replace(/^\uFEFF/, "");
  if (raw.length > 1e6) return { issue: { kind: "large" } };
  let rows;
  try {
    rows = JSON.parse(raw);
  } catch {
    return { issue: { kind: "json" } };
  }
  const issue = planIssue(rows);
  if (issue) return { issue };
  return { rows };
}

export function counts(rows, en) {
  const active = rows.filter((r) => r.enabled !== false).length;
  return en
    ? `Total ${rows.length} · Enabled ${active} · Paused ${rows.length - active}`
    : `共 ${rows.length} 项 · 启用 ${active} · 暂停 ${rows.length - active}`;
}

// A corrected export can retain its run time. Do not show a stale receipt
// while the queue is paused or a replacement receipt is being collected.
export function matchesPlan(row, receipt) {
  const value = receipt?.results?.[0]?.value;
  return (
    row.enabled &&
    !row.inProgress &&
    receipt?.sourceTime === row.time &&
    receipt?.status === row.status &&
    value?.schedule === row.summary &&
    value?.title === row.title &&
    receipt.next === row.next
  );
}
