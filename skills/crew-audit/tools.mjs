import { readFileSync } from "node:fs";
import { github, report, missingSources } from "../../lib/personal.mjs";
export const toolNames = {
  project: "项目清单 · package.json",
  plans: github ? "GitHub Actions" : "调度摘要 · plans.json",
};
export const defaults = [
  ["project"],
  ["plans"],
  ["project"],
  [],
  ["project"],
  ["project"],
];
export const usesCollection = () => true;
export function rules() {
  return readFileSync(new URL("./SKILL.md", import.meta.url), "utf8");
}
export async function execute(tool, signal, data, language) {
  signal.throwIfAborted();
  const key = { plans: "ops", project: "daily" }[tool];
  if (!key || missingSources(data, key).length) throw Error("来源不可用");
  return report(data, key, language);
}
