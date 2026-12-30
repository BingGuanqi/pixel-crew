# Pixel Crew

[中文](README.zh-CN.md) · [Quick start](#quick-start) · [Desktop ZIP](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-desktop.zip) · [Skills](#replay-skills)

**Lead an AI team in a local pixel office.** Watch Codex CLI and Claude Code work in parallel. Check their receipts, then approve or return the work.

**[▶ Try a 15s review in your browser](https://bingguanqi.github.io/pixel-crew/#en)** · [Read the receipts](#inside-the-recording) · [Issue brief](https://bingguanqi.github.io/pixel-crew/issue.html#en) · [Tool replay](https://bingguanqi.github.io/pixel-crew/tools.html#en) · [Public CI](https://bingguanqi.github.io/pixel-crew/actions.html#en)

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/shift-en-still.svg"><img src="docs/shift-en.svg" alt="The QA lead splits a job, two reviewers work together and the lead checks their replies. Open the interactive recording." width="720"></picture>](https://bingguanqi.github.io/pixel-crew/#en)

## Quick start

**[Watch Codex CLI and Claude Code side by side](https://bingguanqi.github.io/pixel-crew/sessions.html#en)** · Open up to four JSONL logs, one per pixel desk. Pick a desk to see which tools still lack a result. Logs stay in your browser. Save the empty office to work offline.

<details>
<summary>Make a desk photo for your README</summary>

Open a log in the browser link above and choose **Desk photo**. Pick desks, check the preview and save `pixel-crew.png` beside your README. Paste the copied Markdown. A link to the empty office is optional.

![Desk A and Desk B each have two paired calls and no unanswered requests](docs/session-photo-en.png)

Only desk letters and counts come from your logs. This example uses isolated Codex CLI and Claude Code runs with fixed local model responses. A pair means a result arrived, even if the tool failed. Photos are available on Pages and in current source. The v0.26.0 downloads predate this feature.

</details>

**[Review a package.json in your browser](https://bingguanqi.github.io/pixel-crew/handoff.html#en)** · Choose **Review Pixel Crew** or drop in your own file. Try **Build → Follow up → Draft follow-up**, or check all three items and download your approval. No uploads, script execution or model calls.

**Run the local office** · **Node.js 24+ or 22.x from 22.13** · No key needed. On Windows use `npx.cmd`.

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew.tgz --open
```

Choose **Create snapshot → Run**. Look for `start` and `test`, then **Actions ↓** and **Approve**. This reads the bundled manifest without running scripts or calling a model.

**No Node.js?** [Download the toolkit](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-desktop.zip), extract it and open `START-HERE.html` to watch four sessions or make a README animation offline.

![First launch with Create snapshot above the four departments and New job in the top right.](docs/first-office-en.png)

**Preview your team.** After approval, open **Jobs → Preview team** to check what the lead and two reviewers will receive. The preview makes no model calls. You can assign Codex CLI, Claude Code or an HTTP model to each agent. Testing or dispatching can cost money.

<details>
<summary>First job in pictures · Check the snapshot and preview the team</summary>

Choose **Create snapshot** above the desks. Use the bundled project for your first run. Check that the package is `pixel-crew`, leave the start time blank and choose **Run**.

Compare the report with the [bundled manifest](https://github.com/BingGuanqi/pixel-crew/blob/v0.26.0/package.json). It lists `start` and `test`. Seeing `test` only means the script is declared. **Actions ↓** takes you to the controls. **Approve** saves a baseline for the next comparison.

![The delivery lists two scripts and three dev dependencies. Approve is just below the report.](docs/first-check-en.png)

After approval, open **Jobs**. Choose **Edit draft** for a [one-agent handoff](docs/setup.md#delegate-from-a-snapshot) or **Preview team** for a [lead and two reviewers](#try-the-handoff-from-the-replay). Both previews work without calling a model.

Select **Models & inputs ↓** to see what will be sent. If you see **codex not found**, [change the model for this job](docs/setup.md#check-before-dispatch). Choose **Cancel** to leave the preview.

![The QA lead and two reviewers plan four calls, plus three for a revision. Check inputs, cancel or dispatch at the bottom.](docs/first-plan-en.png)

**Who takes the next job?** A solo handoff uses the approved script names. The QA team reads the current manifest when you dispatch.

<picture><source media="(max-width: 600px)" srcset="docs/first-mobile-en.png"><img src="docs/first-team-en.png" alt="Edit draft for one model call or preview a team plan with four calls and three more for a revision."></picture>

</details>

<details>
<summary><strong>Use your own Node.js project</strong> · Keep the same office</summary>

Press Ctrl+C to stop the previous office. In the folder containing `package.json`, run

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew.tgz --project . --open
```

Check the package name and version, then choose **Create snapshot**. If another job is in focus, use **New job → Project snapshot**. If the file cannot be read, open **How to fix**, save your changes and choose **Check again**. This step creates no job. The first approval establishes a baseline for that folder and package name. Previous jobs stay in the office. The handoff draft only uses script names approved for the current project.

</details>

[Set up one agent](docs/setup.md#start-with-a-single-agent) · [Run a team](#try-the-handoff-from-the-replay) · [Troubleshooting](docs/help.md) · [Install, stop or upgrade](#installation-and-upgrades)

**Pick your next job** · [Plan an issue](#plan-a-github-issue) · [Check CI](#put-the-qa-lead-on-github-actions-duty) · [Make a README animation](https://bingguanqi.github.io/pixel-crew/tools.html#en/readme)

## Inside the recording

**One reviewer never saw the final draft. Would you approve it?** The team had two lines to name the startup script and explain approval. Jump to a stage or open the receipts below.

[Assignment](https://bingguanqi.github.io/pixel-crew/#en/assign) → [A and B in parallel](https://bingguanqi.github.io/pixel-crew/#en/parallel) → [Final check](https://bingguanqi.github.io/pixel-crew/#en/review) → [Your decision](https://bingguanqi.github.io/pixel-crew/#en/decide)

> The startup script is `start`.<br>
> Click Create snapshot → Run → Approve.

<details>
<summary><picture><img src="docs/qa-a.png" width="36" align="absmiddle" alt=""></picture> <strong>Review A</strong> · Script name</summary>

The [original manifest](https://github.com/BingGuanqi/pixel-crew/blob/v0.3.0/package.json#L5-L8) listed `start` and `test`. The reviewer saw the script names. No script was run.

</details>

<details>
<summary><picture><img src="docs/qa-b.png" width="36" align="absmiddle" alt=""></picture> <strong>Review B</strong> · Draft pending</summary>

> The combined onboarding tip was not supplied.

The request specified **Create snapshot → Run → Approve**. B could check that sequence but needed the combined text to verify the two-line limit.

</details>

<details>
<summary><picture><img src="docs/qa-lead.png" width="36" align="absmiddle" alt=""></picture> <strong>QA lead</strong> · Submitted</summary>

The lead saw both replies, checked the final wording and counted two lines. The three tool receipts all came from the same snapshot. [See all four calls](docs/handoff.md#what-actually-ran).

</details>

<details>
<summary><picture><img src="docs/qa-boss.png" width="36" align="absmiddle" alt=""></picture> <strong>You</strong> · Approve or return?</summary>

**Approve the tip.** Both lines meet the brief. The lead could check the final wording that B had yet to see.

**Need proof the app started?** Return it and ask for a launch record. Three copies of the script list still tell you nothing about execution.

The recording stops before human approval. [What evidence would you want?](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md) Keep private details out of public feedback.

</details>

[Offline review · includes the v0.22.0 command ↓](https://github.com/BingGuanqi/pixel-crew/releases/download/tour-v1.0.0/pixel-crew-tour.html) · [Try this handoff](#try-the-handoff-from-the-replay)

## Plan a GitHub issue

**[Prepare an issue brief in your browser](https://bingguanqi.github.io/pixel-crew/issue.html#en)** · Paste a public issue link or choose **Read Pixel Crew #1**. Keep just **Scope**, add an acceptance check and copy the draft. The share link only prefills the repository and issue number. The reader chooses when to fetch the latest text from GitHub.

In the local office choose **New job → GitHub Issue** and preview the same issue. Replace the goal with your draft. For [the keyboard request](https://github.com/BingGuanqi/pixel-crew/issues/1), choose **Use Pixel Crew #1 → Preview**. Neither preview calls a model.

**The team’s plan** · The reviewers proposed a keyboard shortcut, flagged a risk of losing focus and wrote acceptance checks. Approving the plan locally left the issue open.

<details>
<summary>Inspect the draft, model inputs and delivery times</summary>

![Issue title, editable goal, QA lead, two reviewers and the cost of a revision](docs/issue-en.png)

1. Edit the quoted text. Preview reads the title and body anonymously from GitHub. It skips comments and pull requests and marks long excerpts.
2. Check **Models & inputs**. The default QA lead divides the work, two reviewers work in parallel and the lead reviews their plan and acceptance checks. That takes four calls, plus three if revised. If the QA team is too small, the draft starts with one agent.
3. **Dispatch** sends the job to the selected providers. Tools start disabled. Check any attached skills and remove sensitive details first. **Approve** records your decision locally. Pixel Crew never comments on or closes the issue.

**One proposed check** · Focus the slider at 13 ms. Hold Shift and press Right, Left, Left. Expect 34, 13 and 5 ms, with focus still on the slider.

This planning job took four Codex CLI calls over 84.733 s. The two reviewers overlapped for 29.388 s. Project tools were off. The team did not implement or test the shortcut.

</details>

## Try the handoff from the replay

[Connect a model](docs/setup.md) for each participant. In **New job**, pick a template to preview the goal, team and model routes. You can edit or cancel before sending.

<details>
<summary>Compare templates, calls and revision costs</summary>

| Template | Default team | Planned model calls | One automatic revision |
| --- | --- | ---: | ---: |
| Onboarding tip | QA lead + two reviewers | 4 | +3 |
| Project handover | Engineering lead + one engineer | 3 | +2 |

Use **Change model** on a draft to switch one agent or the whole group for this job. Revisions keep the selection. Staff defaults stay the same. [Check the model and preview each employee’s inputs](docs/setup.md#check-before-dispatch) without leaving your draft. Tests run separately from jobs. A provider can retry a request, so the call estimate is not a spending limit.

Both templates send read-only manifest receipts to the selected models when you confirm. Check the skills and tools in the preview. Calls can incur costs. If a template is unavailable, check that the project has a readable package.json and that the lead and required teammates each have only the manifest tool enabled.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/office-en.png">
  <img src="docs/tour-en.gif" alt="The QA lead splits a job, two reviewers work in parallel, and the manager inspects the manifest and delivery.">
</picture>

</details>

### One real run

Open an agent’s desk to inspect its assignment, elapsed time and receipts. In another four-call run, two reviewers prepared a first-run checklist.

<details>
<summary>See a desk and the delivery side by side</summary>

| Open a desk | Review the delivery |
| --- | --- |
| [![An agent's current assignment and elapsed time](docs/desk-en.png)](docs/desk-en.png) | [![The lead's review with receipts and a checklist](docs/review-en.png)](docs/review-en.png) |

- **Pick a team.** Start with one agent, a department lead and up to four teammates, or a five-person workflow with separate planning and review.
- **Follow the handoffs.** **Jobs** show active stages, evidence and timing. A failed automated review triggers one revision round. You make the final call.
- **Bring your own models.** Choose Codex CLI, Claude Code or a compatible HTTP endpoint per agent. [Configure optional Skills and tools](docs/setup.md). Connected models can incur costs.

</details>

[Test a local model](docs/setup.md#local-chat) · [Connect a scheduler](docs/setup.md#optional-automation-feed) · [Check the queue](docs/setup.md#local-queue)

### How much work actually overlapped?

In the two-line onboarding job, the team delivered in **62.567 s**. The reviewers worked in parallel for **33.677 s**. [Open the offline player](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html) and select **Review B** to see when the calls overlapped. In the timeline, **A** is the QA lead, **B** is Review A and **C** is Review B.

<details>
<summary>4 model calls · 62.567 s to delivery · 33.677 s in parallel</summary>

```text
A  +####+............+####+
B  .....+############+.....
C  .....+############+.....
```

Each row is one agent. `#` full interval · `+` partial · `.` no call. Times below are seconds from job start.

| Call | Start | End | Duration |
| --- | ---: | ---: | ---: |
| A1 | 0.002 | 14.141 | 14.139 |
| B1 | 14.144 | 47.825 | 33.681 |
| C1 | 14.147 | 47.824 | 33.677 |
| A2 | 47.826 | 62.565 | 14.739 |

Parallel time counts each instant with two or more active calls once. Delivery excludes queueing and human review.

</details>

<details>
<summary><strong>What happens when you send work back?</strong> · Compare a real revision</summary>

In a separate run, the QA team listed two scripts. We asked them to keep that line and say whether the receipts showed that either script ran.

```diff
 Scripts start, test
+The receipts do not show whether either script was run.
```

The team made the requested edit. The manifest alone cannot prove a successful run. The job is still awaiting human approval.

After two rounds of changes, [compare V3 with the first draft](docs/handoff.md#review-three-versions) to catch a requirement that disappeared along the way. Opening a saved version makes no model calls.

[Inspect the delivery](docs/revision-en.png) · [See the two rounds and reproduce the review](docs/handoff.md#compare-a-revision)

</details>

<details>
<summary>Export a handoff for a README or review</summary>

**Put your desks in a README.** Open the [offline player](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html) and choose **README ↓**. Try this recording or load your anonymous report. [Get the animation, still and embed code](docs/handoff.md#make-a-desk-animation)

[![Recorded QA job with four model calls and two parallel reviewers](docs/replay-en.svg)](docs/handoff.md)

[Still PNG](docs/timing-en.png) · [Inspect the four timestamps and roles](docs/handoff.md#replay-a-handoff)

Open a delivered model job → **Call timeline**. Hover over a bar for exact times or select it to jump to the start. Use **‹** and **›** to step between call boundaries. The letter beside each name matches the exported table. Replay uses existing receipts. It makes no model requests.

**Add the table to a GitHub review.** Open **Call timeline → Preview anonymous Markdown for GitHub**. Check the table, then copy it or download the `.md` file. Paste it into a README or a review draft for a collapsible report without image uploads. Nothing is posted automatically.

Expand **Preview anonymous replay** to save an animated SVG for your own README. For a still image, choose **Preview anonymous PNG**. Both formats use fixed characters and letters. They include only relative timing and counts. Check the preview before sharing.

Select **Review B** in the offline player to see both desks light up at 14.147 s. Select **QA lead** twice to jump from planning to delivery.

[Office still](docs/office-en.png) · [Parallel desks](docs/replay-desks-en.png) · [Load a report](docs/handoff.md#offline-player) · [Compare two deliveries](docs/handoff.md#compare-two-deliveries)

</details>

## Replay skills

**Which tool waited longest?** Use the [same skill](https://github.com/BingGuanqi/pixel-crew/tree/main/tools/trace/pixel-crew-replay) in Claude Code or Codex. It needs Node.js 24 and runs independently of the office.

In the [public recording](docs/tool-replay.svg), one search took 36 ms to return. Another call was pending the whole time. [Which group spent the most time waiting alone?](#make-a-wait-time-card)

### Replay with Claude Code

<details>
<summary>Install the plugin, try the seven calls or uninstall</summary>

Run this in a terminal to add this GitHub repository as a plugin source and install the Claude Code plugin. It contains one skill, no hooks or MCP servers.

```sh
claude plugin install pixel-crew-replay --marketplace BingGuanqi/pixel-crew
```

Start a new Claude Code session and try

```text
/pixel-crew-replay Which tool waited longest in the bundled public example? How much time had multiple requests pending?
```

<details>
<summary>Install in a session, check or remove the Claude Code plugin</summary>

Inside Claude Code, you can also use `/plugin install pixel-crew-replay --marketplace BingGuanqi/pixel-crew`. This repository hosts its [own catalog](https://github.com/BingGuanqi/pixel-crew/blob/main/.claude-plugin/marketplace.json). Run `claude plugin details pixel-crew-replay` in a terminal to check the skill. If another command has the same name, use `/pixel-crew-replay:pixel-crew-replay`.

Use these terminal commands to remove the plugin and this repository as a source.

```sh
claude plugin uninstall pixel-crew-replay@pixel-crew
claude plugin marketplace remove pixel-crew
```

</details>

</details>

### Ask Codex about tool waits

<details>
<summary>Install the skill and try it on the same recording</summary>

Paste this into Codex to install the standalone Codex skill.

```text
$skill-installer Install https://github.com/BingGuanqi/pixel-crew/tree/main/tools/trace/pixel-crew-replay
```

On the next turn, try

```text
$pixel-crew-replay Which tool waited longest in the bundled public example? How much time had multiple requests pending?
```

</details>

### Make a wait time card

<details>
<summary>See how long each tool waited alone and export an SVG</summary>

[![Of 106 ms, 39 had one pending call, 51 had multiple and 16 had none. Shell spent the most time alone at 23 ms.](docs/waits-en.svg)](docs/waits-en.svg)

**Shell spent 23 ms waiting alone.** Search accounted for 11 ms and Read for 5 ms. That adds up to all 39 ms with exactly one matched call pending. Two simultaneous searches count as overlap too. Time alone does not prove the whole task was blocked.

Ask the replay skill to “Make a static card from the bundled public example.” Or run this in an extracted [source ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip).

```sh
node tools/trace/pixel-crew-replay/scripts/replay.mjs --card --example
```

Replace `--example` with a quoted local JSONL path for your own session. The card includes fixed groups and aggregate numbers only. It cannot replay individual calls. Review `pixel-crew-waits.svg` before embedding it in your README. Existing files are never overwritten.

</details>

### Use your own session

Specify one local Codex CLI or Claude Code JSONL file. Keep the log out of chat. The script reads it locally and the assistant sees group names and timing statistics. Ask for an animation to write an SVG. Check its embedded groups and relative intervals before sharing.

## Animate a session

**[Make a GitHub README animation](https://bingguanqi.github.io/pixel-crew/tools.html#en/readme)** from a Codex CLI or Claude Code session. Try the recording below or choose a local JSONL file. A lit desk is waiting for a result. Labels count calls per group. The graph tracks pending requests.

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/tool-replay.svg"><img src="docs/tool-motion.svg" alt="Seven calls with three requests pending at the peak and 51 ms of overlap"></picture>](https://bingguanqi.github.io/pixel-crew/tools.html#en)

These 106 ms come from Claude Code reading public files with a fixed local test provider. At 13 ms, one read and two searches were waiting. Three requests light up just two desks. [Still at the first peak](docs/tool-replay.svg)

**Add it to your repo.** Inspect the data and Markdown, download the ZIP and put both SVGs beside your README. Paste the contents of `embed.md`. Readers who prefer reduced motion get a still. Both SVGs include every tool group, relative interval and excluded count, even for hidden desks. A clickable replay link is optional for your own files. If the link would exceed 1,800 characters, the snippet explains how to replay the SVG instead.

**[Open your own session in the browser](https://bingguanqi.github.io/pixel-crew/tools.html#en/open)**. Choose a Codex CLI or Claude Code JSONL file, or a Replay SVG. The browser reads the file locally without uploading it. Select **Overlap** to jump to the first simultaneous requests, then pick a desk to inspect its waits.

**Share with a teammate.** Expand **Review & share a replay link** and inspect the rows before copying a URL or Markdown. The link contains every desk’s tool groups, relative start and end times in milliseconds and the excluded count, even if you filtered the view. Anyone with the link can reconstruct the timeline. It may stay in browser history. For links longer than 1,800 characters, export a complete Replay SVG instead.

**Work offline.** [Download Tool Replay 1.3.1](https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-tools.html) and open the HTML in a browser. Choose **Open the 7-call recording** or select a local JSONL file. Open **Make a GitHub README graphic → Animated SVG → Inspect all embedded data**.

<details>
<summary>Terminal command and keyboard navigation</summary>

**Check one jump.** Choose **Peak pending** to see three requests at 13 ms. **›** (Next boundary) moves to 34 ms with two still waiting. [Try this recording as a first contribution](CONTRIBUTING.md#tool-replay).

**From a terminal.** In an empty folder, substitute your session path. Use Node.js 24 and `npx.cmd` on Windows.

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-motion.tgz ./session.jsonl
```

The command creates `pixel-crew-motion.svg` and prints Markdown. It will never replace an existing file. For offline use, [download the standalone script](https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-motion.mjs) and run `node pixel-crew-motion.mjs ./session.jsonl`. Add `--inspect` before the path to list groups, relative intervals and exclusions without writing anything.

**Keep the original log private.** The 12-second animation in this README has a separate still for reduced motion. It carries every matched category and relative interval, even for filtered-out desks. Times include queue and logging delays and failed requests. Review the data before putting the SVG beside your README and pasting the Markdown. Nothing is posted automatically.

</details>

<details>
<summary><strong>How can I offer a still for reduced motion?</strong></summary>

Some browsers keep animating an embedded SVG when reduced motion is on. The browser ZIP includes a still. To prepare the two files manually in the offline player, save both **Still image** and **Animated SVG** from the same session. Check both files, place them beside your README and use this snippet.

```html
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-tools.svg">
  <img src="pixel-crew-motion.svg" alt="Tool requests waiting for results">
</picture>
```

</details>

<details>
<summary><strong>Where are my logs? Can I follow a running session?</strong></summary>

**[Session office](https://bingguanqi.github.io/pixel-crew/sessions.html#en)** follows multiple files together. Open it from `START-HERE.html` in the desktop ZIP or **Workflows** in the running office. Checks pause in background tabs. Snapshots read once. Stopping freezes the last reading. Desks match independently, so duplicate snapshots count twice. Clear or leave the page to forget all files.

**Watch a session as it changes.** In a supported desktop browser, choose **Follow JSONL** or drop a file on that box. The visible page checks it about every two seconds. A lit desk means the log has no result yet. The tool may have stopped. **Stop & replay** releases the file and replays timed pairs. No Follow button? Open a snapshot and reselect the file to refresh.

![A file with three matched results and two unanswered requests, one at Shell and one at Read](docs/tool-follow-en.png)

*From the public recording above, fed to the viewer in batches. Three results have arrived. Shell and Read each have a request without a result.*

**Share a replay.** Open **Make a GitHub README graphic → Replay SVG → Inspect all embedded data**. The SVG looks like a still image on GitHub. It also carries every tool group and relative interval, even when you filter the list. Check the timings before sharing. Save it beside your README and paste the supplied Markdown. Anyone with the original SVG can open it in Tool Replay to scrub the timeline. Screenshots and the default **Still image** cannot be reopened.

**Use your own session.** Choose one original `.jsonl` file. Never upload, commit or share the log.

- Codex CLI usually writes `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`. The viewer pairs function and custom tool calls with their outputs by ID in `response_item` records.
- Claude Code usually writes `~/.claude/projects/<project>/*.jsonl`. The viewer matches assistant `tool_use` blocks with user `tool_result` blocks by ID.

Choose **Longest wait** to inspect one request. Select a lit desk to filter by tool group. Counts show pending requests and the group total. Each instant with two or more pending requests counts once. Intervals include queue and logging delays, even for failed results. The page flags unmatched records and excludes them from timing.

Only those record types are supported. Maximum 32 MiB and 2,000 tool requests. Preview the full session’s SVG and Markdown for your README. The export uses fixed categories, counts and relative times. Review those before sharing. To [report a compatibility problem](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report.yml), just describe the CLI version, browser and what happened.

</details>

## Put the QA lead on GitHub Actions duty

[![Open the Pixel Crew CI board](docs/ci.svg)](https://bingguanqi.github.io/pixel-crew/actions.html#en/repo/BingGuanqi/pixel-crew)

Click the badge, then **Check** to see the latest 50 runs for this project. [Make a badge for your repository](docs/actions.md#add-a-repository-badge).

**Make a CI animation for your README.** Click the image, then **Check → Make a README animation**. Or paste a public run URL into the [board](https://bingguanqi.github.io/pixel-crew/actions.html#en). [Save both SVGs and copy the snippet](docs/actions.md#make-a-readme-animation) without changing your workflow.

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/ci-board-en-still.svg"><img src="docs/ci-board-en.svg" alt="CI step replay"></picture>](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1)

This build spanned 440 seconds. Colored bars show the recorded step times. For 243 seconds, GitHub recorded no active steps.

**Which Mac job failed to finish?** Open the [cancelled job](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652) or the [successful retry](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613) and click **Check**. **Share this job** gives you a [board link or Markdown](docs/actions.md#share-a-specific-attempt) that keeps the original job selected.

[Open the Actions board](https://bingguanqi.github.io/pixel-crew/actions.html#en) and paste a public run or job URL. Select the exact attempt you want reviewed. [Hand it to the QA lead](docs/actions.md#hand-off-to-the-qa-lead).

<details>
<summary>Add the pixel timeline to your own workflow</summary>

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/ci-replay-en-still.svg"><img src="docs/ci-replay-en.svg" alt="Three jobs over 192 seconds. Steps covered 175 seconds and overlapped for 87 seconds."></picture>](docs/actions.md#save-a-replay-for-your-readme)

Gray shows job spans. Color shows recorded steps. Add this job under `jobs:` in your workflow, alongside `test`. Replace `test` with your job ID. A matrix needs just one ID.

```yaml
  timeline:
    needs: test
    if: ${{ !cancelled() }}
    permissions: { actions: read }
    uses: BingGuanqi/pixel-crew/.github/workflows/pixel-crew.yml@fce19e827e26687b7f741ac53391a18d87180123
    with:
      replay: true
```

Sign in to GitHub and open **Actions → your run → Summary → Download replay, still and README snippet**. The artifact lasts seven days. Unzip it, place both SVGs next to your README and paste the contents of `embed.md`. Review the timings before sharing.

This adds one Ubuntu job and may use Actions minutes. [Summary only](docs/actions.md#save-a-replay-for-your-readme) · [Inspect the workflow](https://github.com/BingGuanqi/pixel-crew/blob/fce19e827e26687b7f741ac53391a18d87180123/.github/workflows/pixel-crew.yml)

</details>

<details>
<summary><strong>CI · Did all three jobs overlap for 89 seconds?</strong></summary>

This summary uses the public timestamps from [run #159](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649) at the time of reporting. The timeline job was still running and the release check was skipped.

**3/5 jobs timed** · Window 192 s · Overlap 89 s

| Job | Start → End | Time |
| --- | :---: | ---: |
| [1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601745)<br>Pass | `█████····`<br>0 → 91 s | 91 s |
| [2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594600929)<br>Pass | `█████████`<br>2 → 192 s | 190 s |
| [3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601673)<br>Pass | `████·····`<br>5 → 69 s | 64 s |

Step coverage **175 s** · Step overlap across jobs 87 s · No step recorded for 17 s

Some steps extend outside their job timestamps. Only the part inside each job counts.

One job 103 s · No timed job 0 s

Peak · **3 jobs** at +5 s · [Job 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601745), [Job 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594600929), [Job 3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601673)

[Job 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594600929) ran alone for the final **101 s** of the timed jobs.

This attempt only. Open jobs (including this report), skipped jobs and missing times are excluded. Overlap counts time with two or more jobs once. Spans can include waiting.

**All three ran together for 64 s.** Windows started first, macOS joined at +2 s and Ubuntu ran from +5 to +69 s. The 89 s includes every second with at least two jobs active. After Windows finished at +91 s, only macOS remained.

[Add this timeline to a workflow](docs/actions.md#add-a-job-timeline-to-github-actions) · No model or local setup required.

</details>

<details>
<summary>Inspect a cancelled job or follow a repository</summary>

**Did the tests actually run?** [Download the v0.26.0 board](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-actions.html) and open it in your browser. Choose **Explore a real retry → Compare with attempt 1 → Check runner**. [Check why a 901-second Mac job has no steps](docs/actions.md#compare-two-attempts).

**Have a job link?** Paste it into the board and choose **Check**. Compare the [cancelled Mac job](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652) with the [passing retry](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613) from the same run. Each link opens its own attempt, even after a retry. [How to check a job](docs/actions.md#inspect-a-job-link)

**Time a build.** On the same board, select **Inspect a real run**. [Find the 211-second gap](docs/actions.md#time-one-run) without installing anything or signing in.

**Hand off that exact attempt.** Open **Review this attempt in Pixel Crew** on the board. If your office is running, paste the link under **New job → GitHub Actions**. [Inspect the jobs and draft a review](docs/actions.md#hand-off-to-the-qa-lead) before deciding whether to call a model.

**Watch a repository.** With Node.js 24+ or 22.x from 22.13.0, try Pixel Crew’s own public runs or substitute your public repository.

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew.tgz --github BingGuanqi/pixel-crew
```

Open the printed URL and choose **Create report → Run → Approve**. Check the QA lead’s inbox for failures. Each repository has a separate office. Public status checks run every three minutes by default without a model. [See a real handoff and data scope](docs/actions.md#hand-off-to-the-qa-lead)

**Which step failed?** [Inspect a single attempt and draft a QA review](docs/actions.md#inspect-one-attempt) in the office. See why a failed run can have zero failed test steps.

| What do you want to do? | Start here |
| --- | --- |
| Add a chart to CI | [Copy a five-line summary job](docs/actions.md#save-a-replay-for-your-readme) · In [this run](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788), a 211 s gap separated the Windows finish from the Mac start. |
| Time a GitHub Actions run | [Download the HTML board](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-actions.html) and paste a public run URL. [Find the longest gap](docs/actions.md#time-one-run) · [29-second handoff](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.6.0/pixel-crew-qa-en-US.mp4). |
| Review package changes on a PR | [Check every changed package.json](docs/actions.md#review-a-package-in-a-pull-request) in a monorepo. See script and dependency counts by file. [Actual run](https://github.com/BingGuanqi/pixel-crew/actions/runs/52504552164) · No model or installation. |

</details>

## What changed since you approved the project?

Run the launcher with `--project .` in your Node project. Approve a snapshot. After a change, choose **Compare snapshot** in the office or run **New job → Project snapshot** again. Check added, changed and removed scripts or dependencies, open the baseline, or download the Markdown report. No model is involved.

<details>
<summary>Compare manifests or ask for a follow-up</summary>

**Changed the project before approving?** The office rereads `package.json` when you approve a comparable snapshot. If `start` became `dev`, you can see both names and [create a fresh snapshot](docs/setup.md#check-a-pending-snapshot) before handing the task to an agent. This check costs no model calls.

**Start with one file.** Open [Compare 1.4](https://github.com/BingGuanqi/pixel-crew/releases/download/compare-v1.4.0/pixel-crew-compare.html) and paste the [v0.26.0 manifest](https://github.com/BingGuanqi/pixel-crew/blob/v0.26.0/package.json) into either panel. Choose **Project handoff**. You should see `start`, `test`, no matching build name and three dev dependencies. Preview the Markdown before downloading it. The checklist keeps common script names, matching `pre` and `post` names, counts and your review decisions. It never runs the scripts. With two files, **New version handoff** follows the right panel, even when you filter changes.

**Hand back one question.** Mark **Build → Follow up** and choose **Draft follow-up**. Copy the task into the **Goal** of a new job in the office for that project. Only flagged items go into the draft. Nothing is sent automatically. After you verify each item, mark all three **Checked**, then choose **Approve handoff** and save the Markdown. Approval records your review of the loaded handoff only. It never approves an office job. Replacing the reviewed file resets the review, even at the same version.

**Try two files from GitHub.** Open the [offline comparison tool](https://github.com/BingGuanqi/pixel-crew/releases/download/compare-v1.4.0/pixel-crew-compare.html) in your browser. Copy the full `package.json` from [v0.2.0](https://github.com/BingGuanqi/pixel-crew/blob/v0.2.0/package.json) and [v0.4.0](https://github.com/BingGuanqi/pixel-crew/blob/v0.4.0/package.json) into **Paste JSON** on each side. Press **Ctrl+Enter** or **⌘+Enter** to apply each paste. You should see one changed dependency, `lucide-static`. If you pick a lockfile by mistake, restore the previous input.

Search by name or select **Added**, **Changed** or **Removed**. A filtered download includes matching names from **all pages**. Reset the filters to export the full report. The manifests stay on the page. Check for private names before sharing.

Comparing Pixel Crew [v0.2.0 and v0.4.0](https://github.com/BingGuanqi/pixel-crew/compare/v0.2.0...v0.4.0) flags one changed dependency. The name `lucide-static` stayed the same while its declaration changed from `^1.96.0` to `1.96.0`. [Scope and storage](docs/setup.md#snapshot-comparisons)

</details>

## Installation and upgrades

Install **Node.js 24+ or 22.x from 22.13.0**. Your first snapshot works offline without a model, account or API key. The desktop ZIP and npx share one office. Stop it with Ctrl+C before switching.

<details>
<summary>Choose a ZIP, launch it and keep existing jobs</summary>

| Download | What happens when you start |
| --- | --- |
| [Desktop ZIP · v0.26.0](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-desktop.zip) | Reopens the same office as npx in `~/.pixel-crew/`. Includes `START-HERE.html`. |
| [Source ZIP · main](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip) | The **Code → Download ZIP** option. Each extracted folder has its own `.data/`. Back it up before deleting the folder. |

**Either ZIP** · Extract the whole folder. Double-click `Start.cmd` on Windows or `Start.command` on macOS. On Linux run `sh Start.command`. The launcher opens the local URL in your browser. No npm install or build step.

The scripts are unsigned. If blocked, review the files. To start manually from a trusted folder, run `node office/cli.mjs` for the desktop ZIP or `node cli.mjs --data .data` for source.

**[Start with npx](#quick-start)** · Restarting may require an internet connection. For offline use, download the desktop ZIP while connected.

**Windows** · In Command Prompt or PowerShell, use `npx.cmd` in place of `npx`. Open `%USERPROFILE%\.pixel-crew` in File Explorer to find your office data.

If npm asks to install Pixel Crew, confirm to continue. Leave the terminal open. Press Ctrl+C to stop. Run the same command again to reopen your office. Settings and jobs live in `~/.pixel-crew/`. Append `--project .` to the npx or node command to read the current folder’s package.json instead of Pixel Crew’s, or `--port 4322` to change ports.

1. If the browser didn’t open, visit the URL printed in the terminal, usually `http://127.0.0.1:4321`. Switch languages in the top bar.
2. Click **Create snapshot → Run**. This reads the manifest without running scripts.
3. For the bundled project, check the report against the [v0.26.0 manifest](https://github.com/BingGuanqi/pixel-crew/blob/v0.26.0/package.json). Look for `pixel-crew · 0.26.0` and the scripts `start` and `test`, then click **Approve**.

**Upgrading?** Stop the old office, back up your data directory and extract the new ZIP into a fresh folder. Keep the same account and data options. [Check your data location](docs/setup.md#find-your-data).

**Check your version.** Open the gear in the top bar. The footer shows the running office version even when the snapshot describes a different project. To check an extracted ZIP without starting it, run `node office/cli.mjs --version`. [Release notes](https://github.com/BingGuanqi/pixel-crew/releases/tag/v0.26.0) · [Check published files and interpret the results](CONTRIBUTING.md#verify-a-published-office)

**Offline toolkit** · Extract the whole ZIP and open `START-HERE.html` in a browser. Replay a handoff, watch sessions, export a README animation, compare deliveries or review a project offline. Public Issue and Actions lookups need a connection and start only on request. Settings → **Offline guide** covers office setup.

</details>

<details>
<summary>Run from source (separate .data/ directory)</summary>

```sh
git clone https://github.com/BingGuanqi/pixel-crew.git
cd pixel-crew
node cli.mjs --data .data --open
```

Omit `--open` to leave the browser closed. Check [one order and a restart](CONTRIBUTING.md#check-one-order) with Node alone. The full browser suite requires `npm ci` and Chromium. To inspect a different Node project, run `node cli.mjs --data .data --project "../my project"` from Pixel Crew. Only the selected project's package manifest is used by the project reader.

</details>

## Boundaries

The server listens on loopback and has no sign-in. Keep the port private. Jobs, results and settings are stored in plaintext in `~/.pixel-crew/` (npx) or `.data/` (source). An agent's screen shows task events and outputs. No desktop capture is involved. Requests to configured models can leave the machine, including selected skill text and tool receipts. Review [data flow and setup](docs/setup.md) before connecting private projects.

The public build ships with two read-only tools. It does not edit repositories, run arbitrary skill scripts or launch imported schedules. The local queue runs one job at a time with parallel steps inside a job. Keep the server running for scheduled work.

## Help shape the next release

Which handoff is still hard to understand? [Open an issue](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report.yml) with the step, expected outcome and what you saw. Have an idea? [Describe the workflow you want](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md). Please redact private data.

[Good first issues](https://github.com/BingGuanqi/pixel-crew/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) · [Contribution guide](CONTRIBUTING.md) · [Verify one order](CONTRIBUTING.md#check-one-order) · [Core tests](CONTRIBUTING.md#test-a-change-with-node-alone)

[Project cover](docs/social-preview.png) · [MIT](LICENSE) · Icons from [Lucide](https://lucide.dev) are bundled under [their original licenses](LUCIDE-LICENSE.txt).
