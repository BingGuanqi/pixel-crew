import { join } from "node:path";
import { appendFileSync, mkdtempSync, writeFileSync } from "node:fs";
import { timeline } from "./summary.mjs";

try {
  const { markdown, outputs, svg } = await timeline(process.env);
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  let path = "";
  if (svg) {
    const tmp = process.env.RUNNER_TEMP;
    if (!tmp || /[\r\n]/.test(tmp))
      throw Error("Missing runner temp directory");
    path = join(mkdtempSync(join(tmp, "pixel-crew-")), "pixel-crew.svg");
    writeFileSync(path, svg, { flag: "wx", mode: 0o600 });
  }
  appendFileSync(
    process.env.GITHUB_OUTPUT,
    outputs + "replay-path=" + path + "\n",
  );
  console.log("Pixel Crew · " + outputs.trim().split("\n").join(" · "));
} catch {
  console.error(
    "Could not build the job timeline. Use GitHub.com, grant actions: read and check the action inputs. The job list must match this run attempt.",
  );
  process.exitCode = 1;
}
