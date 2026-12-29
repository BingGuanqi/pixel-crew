import { appendFileSync } from "node:fs";
import { timeline } from "./summary.mjs";

try {
  const { markdown, outputs } = await timeline(process.env);
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  appendFileSync(process.env.GITHUB_OUTPUT, outputs);
  console.log("Pixel Crew · " + outputs.trim().split("\n").join(" · "));
} catch {
  console.error(
    "Could not build the job timeline. Use GitHub.com, grant actions: read and check the action inputs. The job list must match this run attempt.",
  );
  process.exitCode = 1;
}
