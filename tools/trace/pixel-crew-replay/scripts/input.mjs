import { open, stat } from "node:fs/promises";
import { maxBytes, parseLog, parseReplay } from "./parse.mjs";

export async function load(path) {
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
