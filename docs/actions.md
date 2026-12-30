# A pixel office for GitHub Actions

[Open in browser](https://bingguanqi.github.io/pixel-crew/actions.html#en) · [Download the HTML file](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-actions.html) · [中文](#用像素办公室查看-github-actions) · [Job summary](#add-a-job-timeline-to-github-actions) · [Package review](#review-a-package-in-a-pull-request) · [Full local office](../README.md#quick-start)

The board runs in your browser. Its optional handoff command opens Pixel Crew v0.25.0 with the selected attempt. If you already have an office running, copy the attempt URL instead.

Open the board online or from the downloaded file. Enter a public GitHub repository as `owner/repo`, paste its GitHub URL or click **Check Pixel Crew**. No installation, token or model required.

## Add a repository badge

[Open this project's board](https://bingguanqi.github.io/pixel-crew/actions.html#en/repo/BingGuanqi/pixel-crew), check the repository name, then select **Check**. The badge is a static shortcut. For a particular failure, [share the exact attempt](#share-a-specific-attempt) instead.

1. Enter a public `owner/repo` on the [online board](https://bingguanqi.github.io/pixel-crew/actions.html#en) and select **Check**. From a single run, use **Check latest runs** to return to the repository.
2. Expand **Add a README badge**, verify the destination and choose **Copy Markdown**. Paste it into your README, or use **Show URL** to copy just the link. Nothing gets committed automatically.
3. The link identifies your repository and language. Every badge uses the same image URL. Each reader must click **Check** to fetch up to 50 recent runs across all branches from GitHub's API. Filters stay local. No workflow changes are needed.

## Make a README animation

Use the online board, the standalone HTML or **GitHub Actions** in the desktop ZIP. All three read a finished public run on demand without changing the workflow. Only the online board offers a link back to the selected result.

1. Open [run #133](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1) or paste a public run or job URL. Choose **Check → Make a README animation**. A job link selects the attempt. The graphic covers all timed jobs in it.
2. Download **Animated SVG** and **Still SVG**. Save both files beside your README with their original names. **Copy snippet** and paste it into the README. GitHub can now show a still to readers who prefer reduced motion.
3. By default the snippet points only to the two local files. On the online board, tick **Link the image** and review the repository and IDs in the snippet. Nothing is posted automatically. The images keep only numbers and relative timing. These patterns may still be identifiable.

Look for 197 seconds with one or more steps and 58 seconds with steps in multiple jobs. Those 58 seconds are part of the 197. The remaining 243 seconds in this 440-second window have no recorded steps, even during parts of some gray job bars. Missing records alone cannot explain a wait.

The board skips earlier results carried over from a retry and skipped jobs. It requires the full list (up to 100 jobs), a positive window, usable job and step times, and at most 2,000 merged step intervals. Empty step lists leave gray bars. The workflow can [save images automatically](#save-a-replay-for-your-readme) before its own reporting job finishes, so a later browser export may show one more job.

## Share a specific attempt

Try [run #133, attempt 1](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1). Click **Check** and look for the 211-second gap between Windows finishing and the Mac starting.

1. In the online board, open a run or choose **Inspect jobs** in a repository list. Expand **Share attempt 1**. Even if you started from a run URL without an attempt number, the link keeps the attempt you inspected.
2. Choose **Copy link**, or **Preview Markdown** to check what will appear in a README or review. If you started from a [job](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652), use **Share this job** to keep it selected. The [retry](https://bingguanqi.github.io/pixel-crew/actions.html#en/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613) has its own job ID.
3. The recipient sees the repository and identifiers before clicking **Check**. GitHub returns the data available at that moment. A running job can change and old records may expire.

These links reveal the repository and IDs. They omit pasted query strings, step fragments, job names and logs. For a table without identifiers, use **Preview anonymous Markdown** in the timeline instead. Pixel Crew never posts either format.

## Inspect a job link

Copy the URL from a public GitHub Actions job page. Paste it into the board and choose **Check**, or use **New job → GitHub Actions → Inspect jobs** in the office. You can also pass it to <code>--review</code>. The office waits for your click.

Try the [cancelled job](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652) and [successful retry](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613) in run #208. The first opens attempt 1, the second opens attempt 2. **Linked job** marks the selected result. The QA draft puts that job first and includes the other jobs for context.

A link ending in <code>/job/ID</code> costs one extra public API request to identify the attempt. Query strings and step fragments are discarded. If the IDs disagree, the check stops. If the job is absent from the first 100 results, open it on GitHub. The office won't draft a review from an incomplete match.

## Compare two attempts

[Download the board bundled with v0.25.0](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-actions.html) and open the HTML in a browser. Choose **Explore a real retry → Compare with attempt 1 → Check runner**. This uses public GitHub records. No token, Node.js or model is needed.

![The Mac job changed from cancelled with no recorded steps to a passing 63-second retry.](attempt-pair-en.png)

Did the Mac run tests for 15 minutes? [Attempt 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52577082744/attempts/1) has a 901-second timestamp span but no steps for the cancelled job. The annotation reports that no runner picked it up. [Attempt 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52577082744/attempts/2) recorded 13 steps and passed in 63 seconds. Click either status to open its job. **Check runner** appears for a cancelled job with an empty step list, no recorded runner and a matching public check link. On a comparison, look below the matched row for the previous job.

Each click reads up to 100 public annotations for that job. Only an explicit hosted runner allocation failure gets a confirmed label. A capacity notice alone leaves the cause open. When in doubt, open the linked job. The board keeps the classification in memory and omits the annotation text from exports.

Try [a Windows retry](https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2). Open **Same status**. Two passing results predate the retry. They appear as **Earlier result** without adding their old durations to this attempt.

- Each comparison reads the preceding attempt once. Reopening the comparison uses the loaded records. Refreshing the run clears them.
- Only names that appear exactly once on each side are paired. A shared label does not prove the tasks ran the same commands. If either list is incomplete, the board skips the comparison.
- The anonymous Markdown and the command for your QA lead still refer to the selected attempt alone.

## Time one run

Open [the board bundled with v0.25.0](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-actions.html) and choose **Inspect a real run**. It loads [run #133](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1). You can also paste a public run URL, even for an older attempt.

![The first gap starts when Windows ends and closes when the Mac starts.](actions-timeline-en.png)

**440 seconds, two gaps.** The finished run includes the reporting job. Exactly one job covered 146 s and multiple jobs overlapped for 61 s. No timed job covered the other 233 s. Stripes mark those intervals.

1. The board selects the longest gap first. [Windows](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612) ended at +89 s. The [Mac](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929) started at +300 s, **211 s** later.
2. Choose **2 / 2**. The remaining **22 s** fell between the Mac finishing and the report starting. Use the two links to inspect the adjacent jobs. Switching gaps does not contact GitHub.

These intervals describe completed jobs with usable times. Timestamps alone cannot establish a queue delay, cause or billed time. A truncated list has no gap breakdown.

**Retried only the failed jobs?** Paste the link to [run 137, attempt 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2). GitHub carried over two passing results. Both jobs finished before their new records were created. The board keeps their results visible and excludes them from timing. Windows ran for 78 s, followed by a 7 s gap and a 5 s report. That makes **90 s**. The original report included earlier jobs and remains unchanged.

On retries, the board, workflow summary and QA draft use this same strict timestamp check. Missing or equal timestamps cannot establish that a result came from an earlier attempt.

- A run URL opens the most recent attempt. A link ending in `/attempts/1` opens the first one. Compare [the cancelled job in attempt 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52461759764/attempts/1) with [the passing retry](https://github.com/BingGuanqi/pixel-crew/actions/runs/52461759764/attempts/2).
- A direct check reads the run, then up to 100 jobs from that attempt. Only finished jobs with both timestamps count. Skipped jobs are excluded. Check the timed count before drawing conclusions. **Check latest runs** returns to repository mode, where you can filter by branch or save a PNG.
- **Preview anonymous Markdown** shows relative times in chart order. Check the table before copying. The board leaves out names, IDs and links and never posts anything. To copy fresh data after a failed refresh, retry the check first.

## Add a job timeline to GitHub Actions

Which jobs ran together at the busiest point? Which one finished last? Pixel Crew draws the chart directly on a workflow’s **Summary** page. No checkout, AI model or local office is needed.

**[Run #133](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1) · Why 412 s here and 440 s on the board?** The summary runs before its own job finishes. Its three completed tests cover a 412 s window. Below is the new summary rebuilt from those public timestamps. The board later includes the 22 s gap and 6 s reporting job.

**3/4 jobs timed** · Window 412 s · Overlap 61 s

| Job | Start → End | Time |
| --- | :---: | ---: |
| [1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612)<br>Pass | `██·······`<br>0 → 89 s | 89 s |
| [2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967844)<br>Pass | `██·······`<br>4 → 65 s | 61 s |
| [3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929)<br>Pass | `······███`<br>300 → 412 s | 112 s |

Step coverage **195 s** · Step overlap across jobs 58 s · No step recorded for 217 s

One job 140 s · No timed job 211 s

Peak · **2 jobs** at +4 s · [Job 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612), [Job 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967844)

Longest gap · **211 s** (89 → 300 s) · [Job 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612) → [Job 3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929).

No timed job covers this interval. The timestamps alone cannot tell us why.

[Job 3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929) ran alone for the final **112 s** of the timed jobs.

This attempt only. Open jobs (including this report), skipped jobs and missing times are excluded. Overlap counts time with two or more jobs once. Spans can include waiting.

### Add it to an existing workflow

#### Save a replay for your README

**Start with the summary.** In an existing GitHub.com workflow, paste this job under `jobs:` at the same level as your tests. Change `needs: test` to a job ID or a list such as `needs: [build, test]`. A matrix needs just one ID. The extra Ubuntu job may use Actions minutes.

```yaml
  timeline:
    needs: test
    if: ${{ !cancelled() }}
    permissions: { actions: read }
    uses: BingGuanqi/pixel-crew/.github/workflows/pixel-crew.yml@fce19e827e26687b7f741ac53391a18d87180123
```

[See a summary-only run](https://github.com/BingGuanqi/pixel-crew/actions/runs/52681479979) · [Inspect the pinned workflow](https://github.com/BingGuanqi/pixel-crew/blob/fce19e827e26687b7f741ac53391a18d87180123/.github/workflows/pixel-crew.yml). Sign in to view the detailed summary, or [preview a chart here](#add-a-job-timeline-to-github-actions). The default is an English summary with no upload. It reads Actions records using the built-in token. No checkout, model or extra secrets are required.

**Want the images too?** Add these lines immediately below `uses:`. To get a Chinese summary, set `language: zh` under `with:`.

```yaml
    with:
      replay: true
```

Call this workflow once per run. Sign in and open **Summary → Download replay, still and README snippet** after a successful upload. You need repository access to download the artifact within seven days. Your README stays unchanged.

Downstream jobs can read `needs.timeline.outputs.timed` and the other outputs `overlap-ms`, `peak-jobs` and `artifact-url`. Handle unavailable measurements as empty values. The link is empty if nothing was uploaded.

<details>
<summary>Customize the upload step or retention period</summary>

Use the expanded job below in place of the reusable workflow. Running both would produce duplicate artifact names.

```yaml
  timeline:
    name: Job timeline
    needs: test
    if: ${{ !cancelled() }}
    runs-on: ubuntu-latest
    timeout-minutes: 2
    permissions:
      actions: read
    steps:
      - id: timing
        uses: BingGuanqi/pixel-crew/timeline@bb582545c5317054a5085b9f9dd2908abe6cf42f
        with:
          links: 'true'
          replay: 'true'
      - name: Save replay
        if: steps.timing.outputs.replay-path != ''
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: pixel-crew-${{ github.run_attempt }}
          path: ${{ steps.timing.outputs.replay-path }}
          if-no-files-found: error
          retention-days: 7
```

</details>

**Get the SVG.** Sign in to GitHub, open the run and download **Artifacts → pixel-crew-1** (the suffix is the attempt number). Unzip it and review both SVGs. Put them next to your README and paste the contents of `embed.md` there. Replace both images to show a different run.

```md
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-still.svg">
  <img src="pixel-crew.svg" alt="CI step replay">
</picture>
```

A robot lights up during its job’s recorded steps. Gray marks the full job span. The cursor crosses the chart in 14 seconds. Reduced motion keeps all bars visible. [See an example](ci-replay-en.svg).

The `replay-path` output points to the generated folder under the runner’s temporary directory. Only **Save replay** uploads its contents. The SVG omits job names, logs, links, IDs and dates. Timing patterns remain visible. Missing step times, a partial job list, a zero-length window or more than 2,000 merged intervals leave the path empty and skip the upload. A job with an empty step list has no colored bar.

- Run the workflow and open **Actions → the run → Summary**. Scroll to **Pixel Crew · Job timeline**. The report runs after the specified jobs, including failed tests, unless the workflow was cancelled.
- The action reads the [job list for the current attempt](https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run-attempt) once using the built-in GitHub token on GitHub.com. It measures **all eligible jobs returned**, including jobs outside `needs`. A retry can contain fewer jobs.
- With `links: 'true'`, numbers open jobs from this run. Remove the `links` line to omit links. Job names and step text stay out of the report. Add `language: zh` under `with` for Chinese.
- **Read the peak.** At +4 s, Jobs 1 and 2 were both active. Their 61 s of overlap counts once. A job ending just as another starts adds no overlap. A zero-duration job cannot lift the peak or interrupt the final job’s solo time.
- When at least two jobs overlap, the summary lists up to four jobs active at the **first peak**. Select the numbers to inspect those jobs. The bars are rounded, so use the times for exact comparisons.

#### Use the numbers in another step

The example gives the action step the ID `timing`. Read the peak in a later step with `${{ steps.timing.outputs.peak-jobs }}`. Check for an empty value before treating an output as a number.

| Output | Value for the run above | Meaning |
| --- | ---: | --- |
| `timed` | 3 | Jobs with usable times |
| `window-ms` | 412000 | First start to last finish |
| `overlap-ms` | 61000 | Time with at least two jobs |
| `solo-ms` | 140000 | Time with exactly one job |
| `gap-ms` | 211000 | Time with no timed job |
| `peak-jobs` | 2 | Most jobs active at once |
| `peak-at-ms` | 4000 | First time that count was reached, relative to the first start |
| `step-coverage-ms` | 195000 | Time covered by one or more recorded steps |
| `step-overlap-ms` | 58000 | Time covered by steps from at least two jobs |

**Cancelled · no steps reported.** [This macOS job](https://github.com/BingGuanqi/pixel-crew/actions/runs/52559878457/job/162623980193) has a 901-second span. The run annotation says GitHub could not assign a hosted runner. Its timestamps still count in the totals. If you see this label, check the run annotations before investigating a slow test.

**Why 61 s of overlap but only 58 s of overlapping steps?** Job 2 spans +4 to +65 s. Its steps span +5 to +63 s, entirely within Job 1’s steps. Pixel Crew counts each instant once, even when steps overlap within one job. The 217 s without step records includes the 211 s gap between jobs. Uncovered time alone cannot identify a cause or measure billing.

Step timing uses the same API response. Skipped steps are ignored. Steps outside their job’s timestamps are clipped to the job. An empty list records zero coverage. A missing list or invalid step times leave both step outputs empty.

A list truncated at 100 jobs leaves the last six outputs empty. With no timed jobs, only `timed` has a value. If all timed jobs took zero time, `peak-jobs` is 0 and `peak-at-ms` is empty.

## Review a package in a pull request

Review all changed `package.json` files in a monorepo with one step. See which scripts or dependencies a PR would change, even when their names stay the same. Pixel Crew writes a job summary on GitHub. No local office, model, project install or PR comment is needed.

**[Actual run](https://github.com/BingGuanqi/pixel-crew/actions/runs/52504552164) · [Source diff](https://github.com/BingGuanqi/pixel-crew/compare/v0.2.0...v0.4.0)** · The dependency `lucide-static` went from `^1.96.0` to `1.96.0`. The version and file list of Pixel Crew also changed. Only one declaration counts.

| Section | Added | Changed | Removed |
| --- | ---: | ---: | ---: |
| `scripts` | 0 | 0 | 0 |
| `dependencies` | 0 | 1 | 0 |
| `devDependencies` | 0 | 0 | 0 |

Save the workflow below as `.github/workflows/package-review.yml`. Open a PR that changes a root or nested `package.json`. In **Actions → Review package changes**, open the run and scroll to the job summary. It compares the PR base commit with GitHub’s proposed merge.

```yaml
name: Review package changes
on:
  pull_request:
    paths: ['**/package.json']
permissions:
  contents: read
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - id: review
        uses: BingGuanqi/pixel-crew@0473d202ce6457b1ee8a69472f29d1134056b83f
        with:
          manifest: '**/package.json'
```

[Four-file test](https://github.com/BingGuanqi/pixel-crew/blob/0473d202ce6457b1ee8a69472f29d1134056b83f/tests/manifest-action.test.mjs#L172-L208) · [CI run](https://github.com/BingGuanqi/pixel-crew/actions/runs/52503962320). The test moves one package, changes one dependency in another, and adds a development dependency at the root. Each row shows the folder containing a changed `package.json`. The root is `.`. The last three columns count additions, changes and removals.

| Folder | + | ~ | − |
| --- | ---: | ---: | ---: |
| `apps/My App` | 0 | 1 | 0 |
| `lib/new` | 1 | 0 | 0 |
| `lib/old` | 0 | 0 | 1 |
| `.` | 1 | 0 | 0 |

**Read the two counts.** `steps.review.outputs.manifests` counts changed files. `steps.review.outputs.total` counts declaration changes (`added` + `changed` + `removed`). If only a version number changed, expect one file and zero declarations. A move between paths counts as a deletion and an addition. Lockfiles and installed versions are outside this check.

- **Control what readers see.** Files are numbered by default. Under `with`, set `paths: 'true'` to show short paths, or `names: 'true'` to list up to 24 short entry names across all files. Review what you can share before enabling either option. Commands and dependency values are omitted.
- **Scope the review.** The workflow filter selects PRs. The action input selects files within those PRs. Keep both patterns for a monorepo, or set both to `apps/web/package.json` to review one file. Omitting the action input checks only the root. Single-file mode has no `manifests` output.
- **Limits.** Review up to 100 changed manifests, 1 MiB per file and 16 MiB combined across the two commits. Missing history, unreadable or invalid manifests and exceeded limits fail the step without partial totals. A change alone does not fail it.
- **Compare two revisions.** Supply full commit SHAs as `base` and `head`. Both commits must be in the checkout. [Inspect the pinned code](https://github.com/BingGuanqi/pixel-crew/blob/0473d202ce6457b1ee8a69472f29d1134056b83f/tools/manifest-action.mjs) · [See the working example](https://github.com/BingGuanqi/pixel-crew/blob/main/.github/workflows/manifest.yml).

## Check a repository

Select a branch, then **Needs review → Inspect jobs**. Click the job name to see GitHub’s original record. The screenshot below shows [an actual Windows test failure](https://github.com/BingGuanqi/pixel-crew/actions/runs/52269447357/job/161642491700). Step 7 ran `npm test`. The [job record](https://github.com/BingGuanqi/pixel-crew/actions/runs/52269447357) contains the installation timeout. The board identifies the step. Diagnosing the cause still requires the logs.

![A failed Windows run with step 7 highlighted in the Actions board](actions.png)

## A failed run with no failed test step

[Run #23, attempt 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52270927023/attempts/1) finished with a failure. Windows and Ubuntu passed. GitHub reported the macOS job as cancelled with no steps. The run annotation explains that GitHub could not allocate a hosted runner. A cancellation alone does not establish the reason. Open the original attempt before deciding what to fix.

![Two jobs passed and one was cancelled without any reported steps](actions-cancelled.png)

[29-second QA recording](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.6.0/pixel-crew-qa-en-US.mp4) · In this Playwright recording, open the QA lead’s desk, select the run, expand the local receipt and approve the report. The recording uses a temporary, empty office and a visible pointer. No model was called. Approval records a local decision and leaves the GitHub result unchanged.

## Hand off to the QA lead

**Review one attempt.** A run can drop out of the last 50 results. Open **Review this attempt in Pixel Crew** on the board and run the command in a Node.js 24 terminal. Try [the second attempt of #137](https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2) directly with

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew.tgz --review https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2 --open
```

1. Already in the office? Choose **New job → GitHub Actions** and paste a public run URL or choose **Use a real retry** for #137. Both paths prefill the form without starting repository polling.
2. Click **Inspect jobs**. The office checks the public run and up to 100 jobs for that attempt, without credentials or logs. A run URL without an attempt resolves to the latest attempt at lookup time. Check the attempt link before continuing. In #137, two earlier results are excluded from the 90-second span.
3. Choose **Draft review**. Check the assignee, job names, links and timings in the editable brief. Tools start off. Dispatching sends the brief to the configured model and may incur charges. Opening the link or drafting alone never dispatches work.

**Watch a repository.** In repository mode, open **Assign this repository to the QA lead**. Review the command, then run it in a Node.js 24 terminal. With the [desktop ZIP](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-desktop.zip) already extracted, run `node office/cli.mjs --github OWNER/REPO` instead. The board passes only the public repository name. The local office fetches its own snapshot.

1. Open the printed address (normally `http://127.0.0.1:4322`). Choose **Create report → Run → Approve** for a local status report. Press Ctrl+C to stop polling.
2. Under **Plans**, inspect an entry, open the original attempt, mark it checked or transfer ownership. The QA lead receives the public run metadata by default. A receipt confirms collection, not a passing build.
3. Model reviews are optional. **Auto-review new runs** can send later completed results including successes to a provider and incur costs. It applies to the same workflow, source repository, branch and event. Confirm the provider, skills and tools first. GitHub executes the workflows. Pixel Crew does not post comments or rerun them.

**Which result gets a review?** From v0.21.1, the office remembers the last run and attempt for each group. A timestamp change alone cannot send the same attempt again. A newer attempt or run can qualify even with the same update time. While paused, automatic reviews wait. After resuming, the next successful sync checks the latest completed result in each group. It does not replay every intermediate run. Reassigning a group or editing its owner turns off automatic review.


### Inspect one attempt

Use [v0.9.0 or later](../README.md#quick-start) with Node.js 24. From the extracted desktop ZIP, run the command below. In a source checkout replace `office/cli.mjs` with `cli.mjs`.

```sh
node office/cli.mjs --github BingGuanqi/pixel-crew --open
```

In **Plans**, open a run and click **Inspect jobs**. This makes one public request for up to 100 jobs from that exact attempt. Check the count for partial coverage. Select a job to open its GitHub record. The office reads job and step metadata without fetching logs.

![A failed run with one cancelled macOS job and no steps](attempt-en.png)

[Run #62](https://github.com/BingGuanqi/pixel-crew/actions/runs/52442705294/attempts/1) failed. Its [only job](https://github.com/BingGuanqi/pixel-crew/actions/runs/52442705294/job/162229455922) was cancelled with no recorded steps. In a real review with Codex CLI, the QA lead recommended checking the annotations before attributing the failure to a test. The manager has yet to approve that review.

- Since v0.16.0, a complete job list with timestamps includes the time breakdown. The editable draft includes the longest gap and its two boundary jobs when present. Check the logs before assigning a cause.
- **Draft review with these jobs** puts public names, results, links and timestamps into editable text. Failed and cancelled steps are listed when available. Check for omissions in long drafts. Tools start off. Only confirming dispatch sends the draft to a configured model.
- **Ask owner** and **Delegate to lead** save the selected run summary when queued. If a retry replaces the run while you are editing, reopen the record. Queued work and revisions keep their original source receipt. Other configured tools can read newer data at execution time.

**Upgrading a GitHub office** · Finish queued manual reviews before upgrading. Older queued reviews without an attempt identity stop before a model call. Select the intended run again to create a new review.

### Read a release check at a glance

In the extracted desktop folder, run `node office/cli.mjs --github BingGuanqi/pixel-crew` with Node.js 24. Open the printed address and choose **Create report → Run**. The three most recent grouped results appear above the full report.

![Three recent checks captured by Pixel Crew on its own repository](recent-ci.png)

At 02:18 UTC on December 29, 2026, [main passed](https://github.com/BingGuanqi/pixel-crew/actions/runs/52431443295/attempts/1) and [the Linux job verified the published files](https://github.com/BingGuanqi/pixel-crew/actions/runs/52431364357/attempts/1). The [separate Apple silicon check](https://github.com/BingGuanqi/pixel-crew/actions/runs/52431364421/attempts/1) was still queued. All eight flagged results belonged to older runs.

The first three entries are ordered by creation time within the grouped results. Click a row to inspect the recorded attempt on GitHub. Expand **All grouped runs** for the full report with flagged results first. The saved overview keeps its original check time. Generate another report to see changes after the next refresh.

![The QA lead receives a Windows test failure in the local office](github-office.png)

**Coverage.** An anonymous request reads up to 50 recent runs every three minutes while the office is open. Manual refreshes reuse this cache. If a refresh fails, the office shows the last successful check (when available) and the earliest retry time. It excludes unavailable runs from the current inbox. A rate limit without a retry time pauses list refreshes for 15 minutes. For each group the office keeps the most recently created completed run and the most recently created unfinished run in that sample. A pending build can coexist with a failure. Older runs and intermediate changes may be missed. The board lists individual runs, so its counts can differ. The office stores metadata such as workflow names, branch names, event, status, timestamps and links in local receipts. It does not fetch step logs or clone the repository.

**Isolation.** With `--github`, data lives in `~/.pixel-crew-actions/repo-owner/repo-name/` using lowercase names. This mode replaces the plans feed, ignores CREW_DATA and CREW_PROJECT, and cannot be combined with `--data`. The optional project reader still reads the bundled manifest unless you explicitly pass `--project`. Ordinary launches keep the existing data path and do not poll GitHub.

## Save a snapshot

Select **Snapshot PNG** to preview the last query. The card covers all returned branches, including other outcomes such as skipped and cancelled runs. The strip reads from oldest to newest. Blue means in flight, orange needs review, green passed and grey covers other outcomes.

Choose **Hide repository name** to omit the project name. Branch names, commit titles and logs are always excluded. **Download PNG** saves a 1200 × 630 image locally. It makes no additional request and publishes nothing. Counts and UTC time remain visible. This is a dated snapshot, so query again for an updated report.

![Pixel Crew snapshot from 25 real GitHub Actions runs](actions-card.png)

- **Scope.** A repository query reads up to 50 recent runs across branches. Branch filters apply to these results. In flight includes queued runs. Needs review includes failures, timeouts, startup failures and action-required runs. Cancelled, neutral and skipped runs remain in All runs. Counts describe historical runs, including failures superseded by later successes.
- **Network.** Opening the file makes no API calls. Querying sends the repository name to GitHub. Inspecting a run reads up to 100 jobs from the selected attempt. No credentials, logs or automated retries. Data stays in memory until you refresh or close the page. GitHub can rate-limit anonymous requests.
- **Last available request.** If GitHub returns a successful run with zero requests left, the standalone board keeps the result and skips the automatic job lookup. After the reset, choose **Inspect jobs**. Already loaded jobs can still be opened offline. This applies to Board 1.0.1 and the board bundled with office v0.14.0 or later.
- **If a check fails**, use the direct GitHub link. During a rate limit, the board pauses both run and job requests. It shows the retry time in your time zone and waits for your next click. If GitHub gives no usable time, the board waits one minute. On a rate limit or connection error for the same target, **Previous results** keeps the original check time, filters and loaded jobs. The PNG and filename also flag previous results. A failed job lookup alone does not invalidate the run list. Reopening job details costs no request until the next successful check. Checking a different repo, run or attempt, or getting a 404 clears previous results.
- **Build.** Run `node tools/actions/build.mjs` from the repository root. The generated HTML includes the office and avatar renderers and the MIT license. Use `node --test tests/actions.test.mjs` with Playwright Chromium for the deterministic offline tests.

## 用像素办公室查看 GitHub Actions

[在线打开](https://bingguanqi.github.io/pixel-crew/actions.html#zh) · [下载单文件看板](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-actions.html) · [运行摘要](#在运行摘要里看并行耗时) · [PR 清单对比](#在-pr-里看清单变化) · [启动完整办公室](../README.zh-CN.md#先跑一张真实工单)

看板在浏览器里运行。需要交给质量主管时，可用看板生成的命令打开 v0.25.0 办公室并带上所选运行记录。办公室已启动时，直接复制这次运行的链接即可。

在线打开看板或用浏览器打开下载的 HTML，输入公开仓库名或 GitHub 仓库网址。也可以直接点「查看 Pixel Crew」。无需安装 Node.js、登录或配置模型。

### 添加仓库看板徽章

[打开本仓库的看板](https://bingguanqi.github.io/pixel-crew/actions.html#zh/repo/BingGuanqi/pixel-crew)，先确认仓库名，再点「查询」。这是一个固定入口，图案不会随构建状态变化。想和同事核对某一次失败，请改用[指定批次链接](#分享指定批次)。

1. 在[在线看板](https://bingguanqi.github.io/pixel-crew/actions.html#zh)输入公开仓库名 `owner/repo`，点「查询」。打开单次运行后，可点「查看最近运行」回到仓库。
2. 展开「添加 README 徽章」，核对目标仓库，点「复制 Markdown」，粘贴到自己的 README。也可以点「查看网址」只复制链接。页面不会提交改动。
3. 链接公开仓库名和语言，图片地址对所有仓库相同。每位读者都要先点「查询」，浏览器才会向 GitHub API 请求所有分支最近的运行，最多 50 条，不带你的筛选条件。不需要修改工作流。

### 生成 README 动画

在线看板、单文件 HTML 和桌面包内的「GitHub Actions」均可按需查询已结束的公开构建并制作动图，无需改动工作流。只有在线看板提供回到原结果的分享链接。

1. 打开[第 133 次构建](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1)，或粘贴公开运行、作业链接。点「查询 → 生成 README 动画」。作业链接用于选定批次，图片展示这一批次内所有有时间记录的任务。
2. 分别下载「动画 SVG」和「静态 SVG」，按原文件名放在 README 旁边。点「复制嵌入代码」，粘贴到 README。偏好减少动态效果的读者会看到静态图。
3. 默认代码只引用这两个本地文件。在在线看板可勾选「点图打开本次公开看板」，检查代码里的仓库名和编号再复制。页面不会自动发布。图片只保留序号和相对时间，时间分布仍可能具有辨识度。

这次构建中，197 秒有步骤记录，其中 58 秒有多个任务的步骤重叠。总跨度 440 秒里还有 243 秒没有步骤记录，部分落在灰色的任务条内。仅凭记录空白无法判断等待原因。

看板排除重跑沿用的早期结果和已跳过的任务。导出要求任务列表完整（最多 100 项）、时间跨度大于零、任务和步骤起止时间有效，合并后不超过 2,000 段。空步骤列表只显示灰条。工作流[自动保存配图](#生成像素回放图)时，汇总任务本身还没结束，之后从浏览器导出可能会多一行。

### 分享指定批次

打开[第 133 次运行的第 1 次尝试](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1)，点「查询」。Windows 结束到 Mac 启动之间有 211 秒空档，试着把这次运行交给同事核对。

1. 在线看板中打开单次运行，或从仓库列表点「查看任务明细」。展开「分享第 1 次运行」。即使原始链接没有指定批次，分享链接也会保留本次查看的批次。
2. 点「复制链接」，或点「预览 Markdown」核对准备放到 README 或评审里的内容。若打开的是[具体作业](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652)，点「分享此作业」可保留选择。[重跑的作业](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613)有另一个编号。
3. 接收方先看到仓库和编号，点「查询」才会向 GitHub 读取当时的结果。进行中的作业可能变化，历史记录也可能过期。

链接包含仓库名和编号，省略原网址的查询参数、步骤锚点、作业名和日志。只想分享不带编号的耗时表，可在时间线里选择「预览匿名 Markdown」。两种格式都不会自动发布。

### 用作业链接定位批次

在 GitHub Actions 的公开作业详情页复制地址，粘贴到看板后点「查询」。在办公室里，点「派发任务 → GitHub Actions」，粘贴地址后点「查看作业」。也可用 <code>--review</code> 预填地址，点击后才查询。

分别试试第 208 次构建中[取消的作业](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652)和[重跑通过的作业](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613)。前者定位到第 1 次，后者定位到第 2 次。「链接指定的作业」会标明选择结果。核验草稿将该作业放在首位，保留同批次的其他作业供参考。

以 <code>/job/编号</code> 结尾的链接会多查询一次 GitHub 公开接口以确定批次。查询参数和步骤锚点会被丢弃。编号不匹配时停止查询。若前 100 项里没有该作业，请在 GitHub 查看原记录，办公室不会据此起草核验单。

### 对比两次运行

[下载 v0.25.0 随附的看板](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-actions.html)，用浏览器打开 HTML，依次点「看看一次真实重跑 → 对比上次 · 第 1 次 → 核对执行机」。数据来自 GitHub 公开记录，无需登录、安装 Node.js 或配置模型。

![Mac 任务第一次取消且没有步骤记录，重跑后 63 秒通过。](attempt-pair-zh.png)

Mac 真的跑了 15 分钟测试吗？[第一次](https://github.com/BingGuanqi/pixel-crew/actions/runs/52577082744/attempts/1)的起止时间相差 901 秒，任务已取消，没有步骤记录。GitHub 注解显示未分配到机器。[第二次](https://github.com/BingGuanqi/pixel-crew/actions/runs/52577082744/attempts/2)记录了 13 个步骤，63 秒通过。点任一状态可打开对应任务。任务取消、步骤列表为空、没有执行机记录，且检查链接与任务匹配时，才会出现「核对执行机」。要看上次的任务，可在配对结果下方核对。

每次点击只查该任务的前 100 条公开注释。只有明确写明托管执行机分配失败才会标为「未分配到执行机」。单独的容量提醒无法确定原因，点任务名可打开原始记录。看板只在内存中保留判断结果，导出时不会带上注释原文。

再试试[这次 Windows 重跑](https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2)。展开「状态未变」，有两项通过记录在重跑前就已结束。看板会标出「早期结果」，不把这两项耗时计入本次。

- 点对比时额外查询一次上次任务。收起再展开复用现有记录，重新查询运行后清空。
- 只配对两边名称完全一致且各出现一次的任务。同名不能证明执行的命令相同。任一列表不完整时跳过对比。
- 匿名 Markdown 和交给质量主管的启动命令依然只对应当前选定的批次。

### 看一次运行的耗时

用浏览器打开 [v0.25.0 随附的看板](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew-actions.html)，点「查看一次真实构建」，读取[第 133 次运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1)。也可以粘贴其他公开运行链接查询。

![最长空档从 Windows 结束到 Mac 开始，条纹标出了两段空档。](actions-timeline-zh.png)

**440 秒里有两段空档。** 构建结束后，报告任务也计入统计。单项运行 146 秒，多项并行 61 秒，其余 233 秒没有计时任务覆盖。图上的条纹表示空档。

1. 默认选中最长的一段。[Windows](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612) 在第 89 秒结束，[Mac](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929) 在第 300 秒开始，中间相隔 **211 秒**。
2. 切到「2 / 2」。剩下的 **22 秒** 位于 Mac 结束和报告开始之间。点开两侧任务的链接可以核对原始记录。切换空档无需重新查询。

只统计已结束且起止时间有效的任务。仅凭这些时间戳无法判断排队时长、空档原因或计费时间。列表被截断时不展示空档分布。

**只重跑了失败的任务？** 把[第 137 次运行的第二次尝试](https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2)链接粘到看板里。GitHub 沿用了两项已通过的结果，任务结束时间都早于本轮记录的创建时间。看板保留结果，计时只算本轮。Windows 运行 78 秒，空档 7 秒，报告 5 秒，合计 **90 秒**。当时生成的旧摘要包含早期任务，仍保留原值。

看板、运行摘要和核验草稿采用同一判断。时间戳缺失或相等时，无法据此认定为早期结果。

- 运行链接默认打开最近一次尝试，末尾的 `/attempts/1` 表示第一次。可以对比[已取消的第一次](https://github.com/BingGuanqi/pixel-crew/actions/runs/52461759764/attempts/1)和[通过的重跑](https://github.com/BingGuanqi/pixel-crew/actions/runs/52461759764/attempts/2)。

- 看板先查指定运行，再查该批次的前 100 个任务。只统计已结束且起止时间完整的任务，已跳过的任务不计入。先核对时间线右上角的覆盖数。点「查看最近运行」可回到仓库模式，筛选分支或保存 PNG。
- 「预览匿名 Markdown」按图中顺序展示相对时间，省略名称、编号原值和链接。核对表格后再复制，看板不会自动发布。刷新失败时请先重新查询。

### 在运行摘要里看并行耗时

同一时间最多有几项任务在跑？当时是哪几项？哪项任务最后结束？Pixel Crew 直接把时间线写进 GitHub Actions 的运行摘要。无需检出仓库、配置模型或安装办公室。

**[第 133 次运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1) · 为什么摘要是 412 秒，看板却是 440 秒？** 生成摘要时，报告任务自身还没结束。下方用公开时间戳重建新版摘要，三项测试共跨 412 秒。构建完成后，看板还计入了最后 22 秒空档和 6 秒报告耗时。

**3/4 项有时间记录** · 跨度 412 秒 · 重叠 61 秒

| 任务 | 开始 → 结束 | 耗时 |
| --- | :---: | ---: |
| [1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612)<br>成功 | `██·······`<br>0 → 89 秒 | 89 秒 |
| [2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967844)<br>成功 | `██·······`<br>4 → 65 秒 | 61 秒 |
| [3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929)<br>成功 | `······███`<br>300 → 412 秒 | 112 秒 |

步骤覆盖 **195 秒** · 跨任务步骤重叠 58 秒 · 无步骤覆盖 217 秒

单项运行 140 秒 · 计时空档 211 秒

并行峰值 · **2 项** · +4 秒 · [任务 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612)、[任务 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967844)

最长空档 · **211 秒** (89 → 300 秒) · [任务 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967612) → [任务 3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929).

这段时间没有计时任务覆盖，仅凭时间戳无法判断原因。

[任务 3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/job/162437967929) 在记录结束前单独运行了 **112 秒**。

仅统计本次尝试。未结束的任务（含本报告）、已跳过或缺少时间的任务不计入。两项或更多任务的记录重叠时只统计一次。记录时长可能包含等待。

#### 生成像素回放图

**先看摘要。** 在 GitHub.com 上打开已有的工作流文件，把下面的任务粘贴到 `jobs:` 下，与测试任务同级。把 `needs: test` 改为实际任务 ID 或列表，例如 `needs: [build, test]`。矩阵任务只写 ID。单独的 Ubuntu 任务可能消耗 Actions 分钟数。

```yaml
  timeline:
    needs: test
    if: ${{ !cancelled() }}
    permissions: { actions: read }
    uses: BingGuanqi/pixel-crew/.github/workflows/pixel-crew.yml@fce19e827e26687b7f741ac53391a18d87180123
```

[查看实际运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52681479979) · [检查固定版本](https://github.com/BingGuanqi/pixel-crew/blob/fce19e827e26687b7f741ac53391a18d87180123/.github/workflows/pixel-crew.yml)。登录可看详细摘要，也可以[直接预览一张图表](#在运行摘要里看并行耗时)。默认生成英文摘要，不上传文件。运行时只读 Actions 记录，无需检出仓库、配置模型或传入密钥。

**需要中文和配图时**，把下面三行加在 `uses:` 之后。只要中文摘要可删掉 `replay: true`。

```yaml
    with:
      replay: true
      language: zh
```

每个工作流调用一次。下一次运行后打开 **Summary**，找到时间线，点「下载像素回放、静态图和 README 片段」。只有成功上传才显示下载链接。附件保留 7 天，下载需要登录并有权访问仓库。上传后不会改动 README。

后续任务可通过 `needs.timeline.outputs.timed`、`overlap-ms`、`peak-jobs` 和 `artifact-url` 取值。统计量缺失时不要把空值当成零。没有上传时链接为空。

<details>
<summary>自己控制上传步骤或保留天数</summary>

以下完整写法与上方二选一，避免重复上传。默认展示英文，需中文可在第一个步骤的 `with:` 下设置 `language: zh`。

```yaml
  timeline:
    name: Job timeline
    needs: test
    if: ${{ !cancelled() }}
    runs-on: ubuntu-latest
    timeout-minutes: 2
    permissions:
      actions: read
    steps:
      - id: timing
        uses: BingGuanqi/pixel-crew/timeline@bb582545c5317054a5085b9f9dd2908abe6cf42f
        with:
          links: 'true'
          language: zh
          replay: 'true'
      - name: Save replay
        if: steps.timing.outputs.replay-path != ''
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: pixel-crew-${{ github.run_attempt }}
          path: ${{ steps.timing.outputs.replay-path }}
          if-no-files-found: error
          retention-days: 7
```

</details>

**下载图片。** 登录 GitHub，打开这次运行，在 **Artifacts** 中下载 **pixel-crew-1**，后缀为尝试次数。解压后核对两张 SVG，放到 README 同级目录，再把 `embed.md` 里的内容粘贴到 README。换一次运行时替换两张图。

```md
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-still.svg">
  <img src="pixel-crew.svg" alt="CI 步骤回放">
</picture>
```

机器人在有步骤记录的时段亮起。灰条是任务跨度，彩条是步骤覆盖时间。游标用 14 秒走完全程，开启减少动态效果后仍保留全部色条。[查看示例](ci-replay-zh.svg)。

Action 通过 `replay-path` 输出运行器临时目录中生成的文件夹路径，只有 **Save replay** 步骤会上传。图中不含任务名、日志、链接、原始 ID 或日期，仍能看到时间分布。步骤时间缺失、任务列表不完整、总跨度为零或合并后超过 2,000 个区间时，路径留空并跳过上传。步骤列表为空的任务只显示灰条。

- 运行工作流，打开「Actions → 本次运行 → Summary」，向下找「Pixel Crew · 任务时间线」。前置测试失败也能生成报告，整次运行被取消时除外。
- 这个 Action 在 GitHub.com 上使用内置令牌，只读取一次[当前尝试的任务列表](https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run-attempt)。`needs` 决定报告何时开始。统计范围包括返回列表中符合条件的其他任务，重跑时可能比首轮少。
- `links: 'true'` 让编号跳转到原任务，删除该行即可隐藏链接。摘要不包含任务名称或步骤文字。删除 `language: zh` 即可使用英文。
- **读懂峰值**　从首项开始算，第 4 秒任务 1 和 2 同时运行，重叠的 61 秒只算一次。两项首尾相接不会增加并行时间。耗时为零的任务既不抬高峰值，也不打断最后一项的独跑时间。
- 至少两项任务同时运行时，摘要列出**第一次达到峰值**时的任务，最多列出四项。点编号可查看对应任务。图条按格取整，精确比较请看时间列。

#### 在后续步骤中使用统计结果

示例中步骤的 ID 是 `timing`，后续步骤可用 `${{ steps.timing.outputs.peak-jobs }}` 读取峰值。转成数字前先检查输出是否为空。

| 输出 | 上面这次运行的值 | 含义 |
| --- | ---: | --- |
| `timed` | 3 | 有效计时任务数 |
| `window-ms` | 412000 | 首项开始到末项结束的毫秒数 |
| `overlap-ms` | 61000 | 至少两项同时运行的毫秒数 |
| `solo-ms` | 140000 | 仅一项任务有时间记录的毫秒数 |
| `gap-ms` | 211000 | 没有计时任务运行的毫秒数 |
| `peak-jobs` | 2 | 同时运行的最多任务数 |
| `peak-at-ms` | 4000 | 从首项开始到首次达到峰值的毫秒数 |
| `step-coverage-ms` | 195000 | 至少有一个步骤覆盖的毫秒数 |
| `step-overlap-ms` | 58000 | 至少两项不同任务的步骤同时覆盖的毫秒数 |

**取消 · 无步骤记录。** [这项 macOS 任务](https://github.com/BingGuanqi/pixel-crew/actions/runs/52559878457/job/162623980193)的时间跨度是 901 秒。运行注释显示，GitHub 未能分配托管运行器。统计时仍计入这段时间。遇到这个标记，先看运行注释，再判断是否需要排查测试耗时。

**任务重叠 61 秒，为什么步骤只重叠 58 秒？** 任务 2 的起止时间是第 4 至 65 秒，步骤记录覆盖第 5 至 63 秒，全程与任务 1 的步骤重叠。同一任务的多个步骤即使重叠，也只算一项任务。没有步骤记录的 217 秒中，包含任务之间的 211 秒空档。仅凭这段时间无法判断原因或计费时长。

步骤统计沿用同一次查询结果。已跳过的步骤不计，超出所属任务的时间只计范围内部分。步骤列表为空时，覆盖时间为零。列表缺失或步骤时间无效时，两项步骤指标留空。

最多读取 100 项。列表被截断时，表中最后六项留空。没有计时任务时，只有 `timed` 有值。所有计时任务均为零时长时，`peak-jobs` 为 0，`peak-at-ms` 留空。

### 在 PR 里看清单变化

一个 PR 同时改了多个子项目？用一个步骤检查所有改动的 `package.json`，在 GitHub 运行摘要里按文件看脚本和依赖的变化。整个过程无需运行本地办公室、调用模型或安装项目依赖，也不会自动评论。

**[真实运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52504552164) · [原始差异](https://github.com/BingGuanqi/pixel-crew/compare/v0.2.0...v0.4.0)** · `lucide-static` 的名称没变，版本从 `^1.96.0` 改成了 `1.96.0`。Pixel Crew 自身的版本号和打包文件列表也有变化，但只有这一项属于对比范围。

| 分组 | 新增 | 修改 | 删除 |
| --- | ---: | ---: | ---: |
| `scripts` | 0 | 0 | 0 |
| `dependencies` | 0 | 1 | 0 |
| `devDependencies` | 0 | 0 | 0 |

把下面的内容保存为 `.github/workflows/package-review.yml`。提交一个修改根目录或子目录 `package.json` 的 PR，在 **Actions → Review package changes** 打开对应运行，向下查看作业摘要。比较的是 PR 的基线提交和 GitHub 生成的预合并结果。

```yaml
name: Review package changes
on:
  pull_request:
    paths: ['**/package.json']
permissions:
  contents: read
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0
          persist-credentials: false
      - id: review
        uses: BingGuanqi/pixel-crew@0473d202ce6457b1ee8a69472f29d1134056b83f
        with:
          manifest: '**/package.json'
```

[四份清单的测试](https://github.com/BingGuanqi/pixel-crew/blob/0473d202ce6457b1ee8a69472f29d1134056b83f/tests/manifest-action.test.mjs#L172-L208) · [CI 运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52503962320)。测试中移动了一个包，修改了另一个包的依赖，又在根目录增加了一项开发依赖。每行列出变动的 `package.json` 所在目录，`.` 表示根目录。后三列依次为新增、修改、移除。

| 目录 | + | ~ | − |
| --- | ---: | ---: | ---: |
| `apps/My App` | 0 | 1 | 0 |
| `lib/new` | 1 | 0 | 0 |
| `lib/old` | 0 | 0 | 1 |
| `.` | 1 | 0 | 0 |

**先看两个数字。** `steps.review.outputs.manifests` 统计变动的清单数，`steps.review.outputs.total` 统计声明变化数（`added`、`changed`、`removed` 之和）。只改一个包的版本号时，前者为 1，后者为 0。文件移动按原路径删除和新路径新增计算。锁文件和实际安装版本不在对比范围内。

- **控制展示内容。** 默认用编号代替路径。在 `with` 下添加 `paths: 'true'` 可展示短路径，添加 `names: 'true'` 可列出所有文件合计最多 24 个短名称。两项独立开关，开启前请确认内容可以向工作流读者公开。报告省略脚本正文和依赖值。
- **选择范围。** 工作流里的 `paths` 过滤器决定哪些 PR 会触发，Action 的 `manifest` 决定检查哪些文件。多项目保留两处通配符，单项目可把两处都改成 `apps/web/package.json`。省略 `manifest` 时只查根目录。单文件模式不输出 `manifests`。
- **限制。** 最多检查 100 份变动清单，每份不超过 1 MiB，两个提交合计不超过 16 MiB。缺失提交、清单不可读或格式有误、超限时会停止检查，不输出部分统计。发现变动本身不会导致失败。
- **指定两个版本。** 通过 `base` 和 `head` 传入完整提交 SHA，本地检出必须包含这两次提交。[查看固定版本源码](https://github.com/BingGuanqi/pixel-crew/blob/0473d202ce6457b1ee8a69472f29d1134056b83f/tools/manifest-action.mjs) · [查看运行实例配置](https://github.com/BingGuanqi/pixel-crew/blob/main/.github/workflows/manifest.yml)。

### 查看仓库

选择分支，点「需关注」→「查看任务明细」，再点击任务名打开 GitHub 原始记录。下例来自[一次真实的 Windows 测试](https://github.com/BingGuanqi/pixel-crew/actions/runs/52269447357/job/161642491700)。看板定位到第 7 步 `Run npm test`，结合原始日志才能确认包安装超时。

每次读取最近最多 50 条跨分支记录，分支筛选仅作用于这批结果。进行中包含排队记录，需关注包含失败、超时、启动失败和需要操作的记录。取消、中立和跳过的记录在「全部记录」中。历史失败会保留，即便后续构建已经通过。

打开文件时不联网。主动查询会把仓库名发送给 GitHub，展开详情会按对应的运行编号和重跑批次查询前 100 个任务。看板不带登录凭据、不读取日志、不后台轮询。刷新或关闭页面会清空结果。匿名请求可能受 GitHub 限流。

如果 GitHub 返回运行结果并提示额度刚好用完，看板会保留结果，暂停自动查询作业明细。额度恢复后点「查看任务明细」即可。已经加载的明细仍可离线查看。独立看板 1.0.1 和办公室 v0.14.0 起随附的看板均支持此功能。

查询失败时，可点链接直接查看 GitHub Actions。遇到限流时，看板会暂停查询运行记录和作业明细，按本地时区显示最早重试时间，到点后可手动再查。若未收到有效时间，默认等待一分钟。同一查询目标遇到限流或断网时，「上次结果」会保留原查询时间、筛选和已加载的任务明细。导出的图片和文件名也会标记为上次结果。单独查询明细失败时，运行列表仍然有效。在下次成功查询前，收起再展开明细不会重复请求。切换仓库、运行、重跑批次或收到 404 时，会清空上次结果。


### 保存状态图

点击「生成状态图」预览上一次查询的全部分支，底部色块从早到晚排列。蓝色代表进行中，橙色代表需关注，绿色代表通过，灰色代表取消、跳过等其他结果。

勾选「隐藏仓库名」可省略项目名称。图片始终不包含分支名、提交标题和日志。点击「下载 PNG」在本机保存 1200 × 630 图片，不会额外请求或自动发布。图片保留统计数字和 UTC 时间，需要最新状态时请重新查询。

![隐藏仓库名后的真实运行快照](actions-card-zh.png)


### 整次运行失败，哪一步出了错？

[第 23 次运行的首次尝试](https://github.com/BingGuanqi/pixel-crew/actions/runs/52270927023/attempts/1)显示失败。Windows 和 Ubuntu 都通过了，macOS 任务被取消，没有步骤记录。进一步查看 GitHub 运行注释才确认当时未分配到托管执行机。只看取消状态无法判断原因。

[29 秒验收录像](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.6.0/pixel-crew-qa-zh-CN.mp4) · Playwright 在隔离的空办公室中打开质量主管的电脑，选中该次运行，展开本机回执，生成并批准简报。录像中用圆点标示鼠标位置。整个过程没有调用模型。批准简报只记录本地决定，不改变 GitHub 运行结果。

### 查看单次运行

下载 [v0.9.0 或更新版本](../README.zh-CN.md#先跑一张真实工单)，用 Node.js 24 在桌面版解压目录运行以下命令。源码版请将 `office/cli.mjs` 换成 `cli.mjs`。

```sh
node office/cli.mjs --github BingGuanqi/pixel-crew --open
```

在「自动化」里打开一条记录，点「查看作业」。每次点击只查询所选运行的一次尝试，最多返回 100 个作业。先核对已显示数量和总数，再点击作业名打开 GitHub 原始记录。办公室只读取作业与步骤信息，不抓取日志。

![工作流失败，唯一的 macOS 作业已取消，没有步骤记录](attempt-zh.png)

[第 62 次构建](https://github.com/BingGuanqi/pixel-crew/actions/runs/52442705294/attempts/1)显示失败，[唯一作业](https://github.com/BingGuanqi/pixel-crew/actions/runs/52442705294/job/162229455922)显示取消，未记录任何步骤。质量主管通过 Codex CLI 实际核验后认为，现有记录无法证明测试用例失败，建议先查看运行注释。这张核验单仍待人工验收。

- v0.16.0 起，完整的作业列表有有效时间记录时，办公室会显示耗时分布。存在空档时，最长空档及两侧作业会一起写入核验草稿，具体原因还需核对日志。
- 「用作业记录起草核验单」把公开名称、结果、链接、时间和已报告的失败或取消步骤写入可编辑正文。长列表会截短，请先核对。工具默认关闭，确认派发后才把正文发给模型。
- 「交负责人核验」和「交组长调度」在入队时保存所选运行的摘要。若编辑期间出现重跑，请重新打开记录。排队和返工都保留原始回执，其他已配置工具仍可能在执行时读取更新的数据。

**升级 GitHub 办公室**　升级前请先处理排队中的手动核验单。旧版排队单若无法确定所选运行，会在模型调用前停止。请重新选择目标运行并派单。

### 怎样看清当前版本的检查结果？

安装 Node.js 24 后，在桌面版解压目录执行 `node office/cli.mjs --github BingGuanqi/pixel-crew`。打开终端打印的网址，点击「生成简报 → 生成工作单」，可在完整简报上方看到分组后最近的三条运行记录。

![Pixel Crew 检查自己仓库时记录的三条运行](recent-ci-zh.png)

北京时间 2026 年 12 月 29 日 10:18，[主分支测试](https://github.com/BingGuanqi/pixel-crew/actions/runs/52431443295/attempts/1)和 [Linux 发布包复验](https://github.com/BingGuanqi/pixel-crew/actions/runs/52431364357/attempts/1)均已通过，[Apple 芯片检查](https://github.com/BingGuanqi/pixel-crew/actions/runs/52431364421/attempts/1)仍在排队。8 条需关注项全部来自更早的运行。

「最近触发」按创建时间展示分组结果中的前三条。点击任一行可查看对应的 GitHub 尝试记录。展开「全部分组记录」后，需关注的结果仍然排在最前。已保存的简报会保留采集时的状态，下一次数据刷新后可重新生成。

### 交给质量主管

**只核验一次运行。** 即使目标已经不在最近 50 条记录里，也能从看板展开「把这次运行交给本地办公室」，在 Node.js 24 终端运行其中的命令。想试试[第 137 次构建的第二次尝试](https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2)，可以直接运行

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.25.0/pixel-crew.tgz --review https://github.com/BingGuanqi/pixel-crew/actions/runs/52509436610/attempts/2 --open
```

1. 已打开办公室时，进入「派发任务 → GitHub Actions」，粘贴公开运行链接，或点「填入真实重跑链接」选择第 137 次构建。两种入口都只预填链接，不启动仓库轮询。
2. 点「查看作业」，办公室会读取公开运行信息和这次尝试的最多 100 项作业，不带凭据，不读日志。普通运行链接未指定尝试序号时，以查询时的最新一次为准。请核对原始链接。第 137 次构建的第二次尝试跨度为 90 秒，两项沿用的结果不计入耗时。
3. 点「起草核验单」，可以修改负责人、作业名、链接和耗时说明。工具默认关闭。派发时才会把任务内容发给配置的模型，可能产生费用。

**持续跟进仓库。** 在仓库模式下，展开「交给本地办公室的质量主管」，检查并复制命令，在已安装 Node.js 24 的终端里运行。已解压桌面 ZIP 的用户可以直接运行 `node office/cli.mjs --github OWNER/REPO`。看板只将公开仓库名放进命令，办公室独立查询。

打开终端打印的网址（默认 `http://127.0.0.1:4322`），点「生成简报」→「生成工作单」→「批准完成」。进入「自动化」打开记录，可查看 GitHub 原始运行、转交或标记核对。回执代表已读取状态，不表示构建通过。按 Ctrl+C 停止。

每三分钟匿名读取最近最多 50 条运行记录。按工作流、来源仓库、分支和事件分组，分别保留最新创建的已完成记录和未完成记录。手动刷新会复用缓存。刷新失败时，办公室会显示最早重试时间和已有的上次成功时间，当次收件箱不计入不可用的运行记录。列表查询遇到限流且无有效重试时间时，默认等待 15 分钟。短时间内多次执行可能遗漏中间结果。默认不调用模型。开启自动跟进会把该组后续已完成的结果（包括成功记录）连同工具和技能信息发给模型，可能产生费用。不会重新运行工作流或向 GitHub 发评论。

**哪次运行会自动派单？** 从 v0.21.1 起，办公室会按组记住上次运行编号和重跑次数。只改更新时间不会重复派单。新运行或新一次重跑即使更新时间相同也能被识别。暂停期间不自动派单，恢复后在下次成功同步时核对每组最新的已完成结果，不逐条补发中间记录。转交任务或编辑负责人会关闭自动跟进。


数据目录为 `~/.pixel-crew-actions/repo-所有者/repo-仓库名/`，名称使用小写。本模式不读取普通办公室的 plans.json、CREW_DATA 或 CREW_PROJECT，不能同时指定 `--data`。项目清单仍默认读取安装包自身，除非显式指定 `--project`。本地回执会保存工作流名、分支名、事件、状态、时间和原始链接，不克隆仓库、不读取日志。
