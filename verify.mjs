import { discover } from "./lib/staff.mjs";
import { probe, recordProbe } from "./lib/probes.mjs";
import { mkdirSync } from "node:fs";
const dir = process.env.CREW_DATA || ".data";
mkdirSync(dir, { recursive: true, mode: 0o700 });
const catalog = discover(dir);
let selected = process.argv.slice(2);
const queue = [...catalog.providers.values()].filter(
  (p) => !selected.length || selected.includes(p.id),
);
async function work() {
  while (queue.length) {
    const p = queue.shift();
    const model = p.url ? p.models[0] : "";
    if (p.url && !model) {
      console.log(p.label, "未配置模型，跳过");
      continue;
    }
    const record = await probe(catalog, dir, p, model);
    recordProbe(dir, p.id, record);
    console.log(
      p.id,
      p.label,
      record.model,
      record.info,
      record.ms,
      ...(record.retry
        ? [
            "重试",
            record.retry.count,
            record.retry.status ? "HTTP " + record.retry.status : "",
          ]
        : []),
    );
  }
}
await Promise.all(Array.from({ length: 3 }, work));
