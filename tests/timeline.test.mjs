import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { replayFiles } from "../timeline/replay.mjs";
import { timeline } from "../timeline/summary.mjs";

const env = {
  GITHUB_REPOSITORY: "crew/project",
  GITHUB_RUN_ID: "1024",
  GITHUB_RUN_ATTEMPT: "2",
  GITHUB_API_URL: "https://api.github.com",
  INPUT_TOKEN: "test-only",
};
const timestamp = (ms) => new Date(Date.UTC(2026, 0, 1) + ms).toISOString();
const job = (id, start, end, changes = {}) => ({
  id,
  run_id: 1024,
  run_attempt: 2,
  name: "local name",
  status: "completed",
  conclusion: "success",
  started_at: timestamp(start),
  completed_at: timestamp(end),
  ...changes,
});
function read(jobs, inputs = {}, total = jobs.length) {
  return timeline({ ...env, ...inputs }, async (url, init) => {
    assert.equal(
      url,
      "https://api.github.com/repos/crew/project/actions/runs/1024/attempts/2/jobs?per_page=100",
    );
    assert.equal(init.redirect, "error");
    return Response.json({ jobs, total_count: total });
  });
}

test("A job summary times one attempt and keeps names, logs, links and absolute times out by default", async () => {
  const data = [
    job(13, 5000, 65000, { conclusion: "failure" }),
    job(11, 0, 65000),
    job(12, 1000, 100000, { conclusion: "cancelled" }),
    job(14, 0, 110000, { status: "in_progress" }),
    job(15, 0, 120000, { conclusion: "skipped" }),
    job(16, 0, 130000, { started_at: null }),
  ];
  const { markdown, outputs } = await read(data);
  assert.equal(
    outputs,
    "timed=3\nwindow-ms=100000\noverlap-ms=64000\nsolo-ms=36000\ngap-ms=0\npeak-jobs=3\npeak-at-ms=5000\nstep-coverage-ms=\nstep-overlap-ms=\n",
  );
  assert.match(markdown, /3\/6 jobs timed/);
  const rows = markdown.split("\n").filter((line) => line.startsWith("| "));
  assert.equal(rows.length, 5);
  for (const row of rows.slice(2)) {
    assert.equal(row.split("|").length, 5);
    assert.match(row, /[█·]{9}`<br>/);
  }
  assert.match(
    markdown,
    /Only Job 2 has a recorded span in the final \*\*35 s/,
  );
  assert.match(
    markdown,
    /2<br>Cancelled · no steps reported .*1 → 100 s .*99 s/,
  );
  assert.match(markdown, /3<br>Fail/);
  assert.doesNotMatch(
    markdown,
    /local name|test-only|https|2026|1024|crew\/project/,
  );
  const zh = await read(data, { INPUT_LANGUAGE: "zh", INPUT_LINKS: "true" });
  assert.equal(zh.outputs, outputs);
  assert.match(
    zh.markdown,
    /任务 2\]\(https:\/\/github.com\/crew\/project\/actions\/runs\/1024\/job\/12\)/,
  );
  assert.match(zh.markdown, /重叠 64 秒/);
  assert.match(zh.markdown, /最后 \*\*35 秒/);
});

test("Exclude idle gaps, tied finishes and missing pages from last-job claims", async () => {
  const a = job(1, 0, 5000),
    b = job(2, 20000, 21000);
  const gap = await read([a, b]);
  assert.match(gap.markdown, /final \*\*1 s/);
  assert.match(gap.outputs, /overlap-ms=0/);
  const tie = await read([a, job(3, 4999, 5000)]);
  assert.doesNotMatch(tie.markdown, /ran alone/);
  assert.match(tie.outputs, /overlap-ms=1\n/);
  assert.match(tie.markdown, /2<br>Pass .*█.*0.001 s/);
  const subset = await read([a, b], {}, 101);
  assert.match(subset.markdown, /Partial list.*2 of 101/);
  assert.doesNotMatch(
    subset.markdown,
    /ran alone|Longest gap|No timed job|Peak/,
  );
  assert.match(
    subset.outputs,
    /solo-ms=\ngap-ms=\npeak-jobs=\npeak-at-ms=\nstep-coverage-ms=\nstep-overlap-ms=\n$/,
  );
});

test("Distinguish no data from a genuine zero-length job", async () => {
  const missing = await read([
    job(1, 4000, 2000),
    job(2, 0, 50, { completed_at: null }),
  ]);
  assert.equal(
    missing.outputs,
    "timed=0\nwindow-ms=\noverlap-ms=\nsolo-ms=\ngap-ms=\npeak-jobs=\npeak-at-ms=\nstep-coverage-ms=\nstep-overlap-ms=\n",
  );
  assert.match(missing.markdown, /No completed job/);
  const instant = await read([
    job(1, 0, 0, { conclusion: "unexpected | status" }),
  ]);
  assert.equal(
    instant.outputs,
    "timed=1\nwindow-ms=0\noverlap-ms=0\nsolo-ms=0\ngap-ms=0\npeak-jobs=0\npeak-at-ms=\nstep-coverage-ms=\nstep-overlap-ms=\n",
  );
  assert.doesNotMatch(instant.markdown, /█|unexpected/);
});

test("Reject a different attempt, mixed runs, duplicate jobs and invalid action inputs", async () => {
  for (const jobs of [
    [job(1, 0, 1, { run_attempt: 1 })],
    [job(1, 0, 1, { run_id: 1001 })],
    [job(1, 0, 1), job(1, 1, 2)],
  ]) {
    await assert.rejects(read(jobs), /Unexpected job list/);
  }
  for (const input of [
    { GITHUB_API_URL: "" },
    { GITHUB_REPOSITORY: "crew/project/other" },
    { GITHUB_RUN_ID: "" },
    { INPUT_LINKS: "maybe" },
    { INPUT_REPLAY: "1" },
    { INPUT_LANGUAGE: "other" },
  ]) {
    await assert.rejects(
      timeline({ ...env, ...input }, () => assert.fail("No network expected")),
      /Invalid action inputs/,
    );
  }
  await assert.rejects(
    timeline(env, async () => new Response("", { status: 403 })),
    /Jobs unavailable/,
  );
});

test("Show the gap between the actual boundary jobs and preserve the last job's duration", async () => {
  const jobs = [
    job(3, 300000, 412000),
    job(2, 4000, 65000),
    job(1, 0, 89000),
    job(4, 434000, 440000, { status: "in_progress" }),
  ];
  const active = await read(jobs);
  assert.match(
    active.outputs,
    /window-ms=412000\noverlap-ms=61000\nsolo-ms=140000\ngap-ms=211000/,
  );
  assert.match(
    active.markdown,
    /Longest gap · \*\*211 s\*\* \(89 → 300 s\) · Job 1 → Job 3/,
  );
  assert.match(active.markdown, /final \*\*112 s/);
  assert.doesNotMatch(active.markdown, /https|local name|2026/);
  const done = await read([...jobs.slice(0, 3), job(4, 434000, 440000)], {
    INPUT_LINKS: "true",
    INPUT_LANGUAGE: "zh",
  });
  assert.match(
    done.outputs,
    /window-ms=440000\noverlap-ms=61000\nsolo-ms=146000\ngap-ms=233000/,
  );
  assert.match(
    done.markdown,
    /最长空档 · \*\*211 秒\*\*.*任务 1.*job\/1\) → .*任务 3.*job\/3\)/,
  );
});

test("Failed-only reruns exclude carried results even with new job IDs and attempt numbers", async () => {
  const old = job(1, 0, 75000, { created_at: timestamp(450000) });
  const other = job(2, 285000, 397000, { created_at: timestamp(450000) });
  const current = job(3, 452000, 530000, { created_at: timestamp(450000) });
  const now = await read([old, other, current]);
  assert.equal(
    now.outputs,
    "timed=1\nwindow-ms=78000\noverlap-ms=0\nsolo-ms=78000\ngap-ms=0\npeak-jobs=1\npeak-at-ms=0\nstep-coverage-ms=\nstep-overlap-ms=\n",
  );
  assert.match(now.markdown, /Earlier results excluded from timing · \*\*2/);
  assert.doesNotMatch(now.markdown, /Longest gap/);
  const onlyOld = await read([old, other], { INPUT_LANGUAGE: "zh" });
  assert.match(onlyOld.outputs, /timed=0\nwindow-ms=\n/);
  assert.match(onlyOld.markdown, /未计入耗时的早期结果/);
  const ambiguous = await read([
    job(4, 1, 2, { created_at: timestamp(2) }),
    job(5, 0, 1, { created_at: "invalid" }),
  ]);
  assert.match(ambiguous.outputs, /timed=2\nwindow-ms=2/);
});

test("Point events cannot split a final solo stretch or create a peak", async () => {
  const a = job(1, 0, 10000);
  const b = job(2, 0, 3000);
  for (const at of [3000, 8000, 10000]) {
    const { markdown, outputs } = await read([job(3, at, at), b, a]);
    assert.match(markdown, /Job 1 ran alone for the final \*\*7 s/);
    assert.match(outputs, /peak-jobs=2\npeak-at-ms=0\n/);
  }
  // No job is running at the end of a trailing gap.
  const gap = await read([b, a, job(3, 11000, 11000)]);
  assert.doesNotMatch(gap.markdown, /ran alone/);
  assert.match(gap.outputs, /gap-ms=1000\n/);
});

test("First peak links the right jobs at a one-millisecond handoff", async () => {
  const rows = [
    job(1, 500, 900),
    job(2, 500, 600),
    job(3, 600, 601),
    job(4, 600, 600),
    job(5, 600, 850),
    job(6, 800, 820),
    job(7, 600, 700, { conclusion: "skipped" }),
    job(8, 501, 700, { created_at: timestamp(999) }),
  ];
  for (const jobs of [rows, rows.toReversed()]) {
    const { markdown, outputs } = await read(jobs);
    assert.match(outputs, /peak-jobs=3\npeak-at-ms=100\n/);
    assert.match(
      markdown,
      /Peak · \*\*3 jobs\*\* at \+0\.1 s · Job 1, Job 3, Job 4\n/,
    );
    assert.doesNotMatch(markdown, /local name|https/);
    const zh = await read(jobs, { INPUT_LINKS: "true", INPUT_LANGUAGE: "zh" });
    const line = zh.markdown.split("\n").find((l) => l.startsWith("并行峰值"));
    assert.match(line, /\*\*3 项\*\*.*\+0\.1 秒/);
    assert.deepEqual(
      [...line.matchAll(/job\/(\d+)\)/g)].map((m) => m[1]),
      ["1", "5", "3"],
    );
    assert.equal(zh.outputs, outputs);
  }
  const partial = await read(rows, {}, 102);
  assert.doesNotMatch(partial.markdown, /Peak/);
  assert.match(partial.outputs, /peak-jobs=\npeak-at-ms=\n/);
});

test("Large peaks keep the summary short and adjacent jobs stay sequential", async () => {
  const matrix = await read(
    Array.from({ length: 100 }, (_, i) => job(i + 1, 3, 5)),
  );
  assert.match(
    matrix.markdown,
    /100 jobs\*\* at \+0 s · Job 1, Job 2, Job 3, Job 4 and 96 more/,
  );
  const chain = await read([job(1, 100, 101), job(2, 101, 103), job(3, 0, 0)]);
  assert.match(chain.outputs, /peak-jobs=1\npeak-at-ms=100\n/);
  assert.doesNotMatch(chain.markdown, /Peak/);
  assert.match(chain.markdown, /Job 3 ran alone for the final \*\*0.002 s/);
});

const step = (start, end, fields = {}) => ({
  status: "completed",
  conclusion: "success",
  started_at: timestamp(start),
  completed_at: timestamp(end),
  ...fields,
});

// Offsets in seconds from the first timed job, without step names.
function recorded(...intervals) {
  return { steps: intervals.map(([from, to]) => step(1000 * from, 1000 * to)) };
}

function publicExample(markdown, runId) {
  return markdown
    .replace(/^## [^\n]+\n/, "")
    .trim()
    .replaceAll(
      "crew/project/actions/runs/1024/",
      "BingGuanqi/pixel-crew/actions/runs/" + runId + "/",
    );
}

test("Both Actions guides reproduce run 133 and its output values", async () => {
  const docs = readFileSync("docs/actions.md", "utf8").replaceAll("\r\n", "\n");
  // The summary job was still open when it read the three completed tests.
  const jobs = [
    job(
      162437967612,
      0,
      89000,
      recorded(
        [1, 2],
        [2, 10],
        [10, 14],
        [14, 25],
        [25, 35],
        [35, 71],
        [71, 85],
        [85, 85],
        [85, 87],
        [87, 87],
      ),
    ),
    job(
      162437967844,
      4000,
      65000,
      recorded(
        [5, 6],
        [6, 7],
        [7, 7],
        [7, 10],
        [10, 27],
        [27, 31],
        [31, 55],
        [55, 62],
        [62, 62],
        [62, 63],
        [63, 63],
      ),
    ),
    job(
      162437967929,
      300000,
      412000,
      recorded(
        [301, 303],
        [303, 306],
        [306, 308],
        [308, 318],
        [318, 327],
        [327, 390],
        [390, 406],
        [406, 406],
        [406, 408],
        [408, 410],
      ),
    ),
    job(4, 434000, 440000, { status: "in_progress" }),
  ];
  for (const language of ["en", "zh"]) {
    const { markdown, outputs } = await read(jobs, {
      INPUT_LINKS: "true",
      INPUT_LANGUAGE: language,
    });
    const example = publicExample(markdown, 52505506788);
    assert.ok(
      example.startsWith("**3/4 ") && docs.includes(example),
      language + " summary differs from the example",
    );
    const section = docs.slice(docs.indexOf(example)).split("\n## ", 1)[0];
    for (const pair of outputs.trim().split("\n")) {
      const [key, value] = pair.split("=");
      assert.ok(
        section.includes("| `" + key + "` | " + value + " |"),
        language + " " + pair,
      );
    }
  }
});

test("The public README explains overlap using the three tests from run 159", async () => {
  const jobs = [
    job(
      162594601745,
      0,
      91000,
      recorded(
        [1, 2],
        [2, 10],
        [10, 14],
        [14, 26],
        [26, 36],
        [36, 74],
        [74, 87],
        [88, 88],
        [88, 90],
        [90, 90],
      ),
    ),
    job(
      162594600929,
      2000,
      192000,
      recorded(
        [-9, -6],
        [-6, -2],
        [-2, 0],
        [0, 24],
        [25, 52],
        [52, 151],
        [151, 172],
        [172, 173],
        [173, 175],
        [175, 176],
      ),
    ),
    job(
      162594601673,
      5000,
      69000,
      recorded(
        [5, 6],
        [6, 7],
        [7, 8],
        [8, 11],
        [11, 22],
        [22, 29],
        [29, 58],
        [58, 68],
        [68, 68],
        [68, 68],
        [68, 68],
      ),
    ),
    job(162596720251, 197000, 201000, { status: "in_progress" }),
    job(162596723029, 192000, 192000, { conclusion: "skipped" }),
  ];
  for (const [language, file] of [
    ["en", "README.md"],
    ["zh", "README.zh-CN.md"],
  ]) {
    const { markdown, svg } = await read(jobs, {
      INPUT_LINKS: "true",
      INPUT_LANGUAGE: language,
      INPUT_REPLAY: "true",
    });
    assert.equal(
      svg,
      readFileSync("docs/ci-replay-" + language + ".svg", "utf8").replaceAll(
        "\r\n",
        "\n",
      ),
    );
    const files = replayFiles(svg, language === "zh");
    const still = readFileSync(
      "docs/ci-replay-" + language + "-still.svg",
      "utf8",
    ).replaceAll("\r\n", "\n");
    assert.equal(files["pixel-crew-still.svg"], still);
    assert.ok(
      readFileSync("docs/actions.md", "utf8")
        .replaceAll("\r\n", "\n")
        .includes(files["embed.md"]),
    );
    const example = publicExample(markdown, 52551454649);
    const text = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
    assert.ok(example.startsWith("**3/5 ") && text.includes(example), file);
  }
});

test("A cancelled job can cover the tail of a timeline without any step ever running", async () => {
  const cancelled = job(1, 0, 901000, {
    conclusion: "cancelled",
    steps: [],
    runner_id: 0,
  });
  const jobs = [cancelled, job(2, 2000, 80000), job(3, 8000, 69000)];
  const report = await read(jobs);
  assert.match(report.markdown, /Cancelled · no steps reported/);
  assert.match(
    report.markdown,
    /Only Job 1 has a recorded span in the final \*\*821 s/,
  );
  assert.match(report.markdown, /Check the run annotations/);
  assert.doesNotMatch(report.markdown, /ran alone|runner allocation failed/);
  assert.match(
    report.outputs,
    /window-ms=901000\noverlap-ms=78000\nsolo-ms=823000\ngap-ms=0\npeak-jobs=3\npeak-at-ms=8000/,
  );
  const zh = await read(jobs, { INPUT_LANGUAGE: "zh" });
  assert.match(zh.markdown, /取消 · 无步骤记录/);
  assert.match(zh.markdown, /最后 \*\*821 秒\*\* 只有任务 1 有时间记录/);
  assert.doesNotMatch(zh.markdown, /单独运行|未分配/);
  const partial = await read(jobs, {}, 105);
  assert.match(partial.markdown, /no steps reported/);
  assert.doesNotMatch(partial.markdown, /final \*\*/);
  const started = await read([
    { ...cancelled, steps: [{ name: "local step" }] },
    jobs[1],
  ]);
  assert.doesNotMatch(
    started.markdown,
    /no steps reported|local step|run annotations/,
  );
  const prior = await read([
    { ...cancelled, created_at: timestamp(902000) },
    jobs[1],
  ]);
  assert.doesNotMatch(prior.markdown, /no steps reported|run annotations/);
});

test("Step overlap counts distinct jobs and ignores touching or skipped steps", async () => {
  const first = job(1, 0, 12, {
    steps: [
      step(4, 8),
      step(0, 5),
      step(6, 7),
      step(2, 2),
      step(8, 12, { conclusion: "skipped" }),
    ],
  });
  const second = job(2, 1, 12, {
    steps: [step(8, 11, { name: "private step" })],
  });
  const { markdown, outputs } = await read([first, second]);
  assert.match(outputs, /step-coverage-ms=11\nstep-overlap-ms=0\n/);
  assert.match(
    markdown,
    /Step coverage \*\*0.011 s\*\*.*No step recorded for 0.001 s/,
  );
  assert.doesNotMatch(markdown, /private step|local name|2026/);
  const third = job(3, 0, 12, { steps: [step(3, 10), step(7, 9)] });
  assert.match(
    (await read([third, second, first])).outputs,
    /step-coverage-ms=11\nstep-overlap-ms=7\n/,
  );
});

test("Step coverage distinguishes a cancelled job with no steps from unknown timing", async () => {
  const empty = job(1, 0, 901000, { conclusion: "cancelled", steps: [] });
  const zero = await read([empty]);
  assert.match(zero.outputs, /step-coverage-ms=0\nstep-overlap-ms=0\n/);
  assert.match(zero.markdown, /No step recorded for 901 s/);
  const missing = /step-coverage-ms=\nstep-overlap-ms=\n/;
  for (const steps of [
    undefined,
    null,
    [null],
    [step(0, 1, { completed_at: null })],
    [step(1, 0)],
    [step(0, 1, { status: "in_progress" })],
  ]) {
    const { outputs, markdown } = await read([
      empty,
      job(2, 0, 1000, { steps }),
    ]);
    assert.match(outputs, missing);
    assert.match(markdown, /Step coverage unavailable/);
    assert.match(outputs, /overlap-ms=1000\n/);
  }
  assert.match((await read([empty], {}, 101)).outputs, missing);
  const old = job(3, 0, 4000, { created_at: timestamp(10000) });
  const current = job(2, 915000, 921000, recorded([916, 917]));
  const zh = await read([old, empty, current], { INPUT_LANGUAGE: "zh" });
  assert.match(zh.outputs, /step-coverage-ms=1000\nstep-overlap-ms=0/);
  assert.match(zh.markdown, /无步骤覆盖 920 秒/);
});

test("Clip step timestamps to each job without filling gaps or moving the window", async () => {
  const data = [
    job(1, 10, 20, { steps: [step(0, 9), step(8, 14), step(18, 27)] }),
    job(2, 30, 35, { steps: [step(5, 40)] }),
  ];
  const { markdown, outputs } = await read(data);
  assert.match(outputs, /window-ms=25\noverlap-ms=0\nsolo-ms=15\ngap-ms=10/);
  assert.match(outputs, /step-coverage-ms=11\nstep-overlap-ms=0/);
  assert.match(markdown, /outside their job timestamps/);
});

test("SVG replay is opt-in and carries only relative times and job ordinals", async () => {
  const hidden = '<script>alert("private-data")</script>';
  const jobs = [
    job(12345678, 5, 105, {
      name: hidden,
      steps: [
        step(0, 30, { name: hidden }),
        step(20, 55),
        step(55, 65),
        step(70, 80, { conclusion: "skipped" }),
        step(85, 120),
      ],
    }),
    job(2, 15, 90, { conclusion: "cancelled", steps: [] }),
    job(3, 1, 3, { created_at: timestamp(4), steps: [step(1, 3)] }),
  ];
  const plain = await read(jobs);
  assert.equal(plain.svg, undefined);
  const { svg, outputs } = await read(jobs, {
    INPUT_REPLAY: "true",
    INPUT_LINKS: "true",
  });
  assert.equal(outputs, plain.outputs);
  assert.match(svg, /prefers-reduced-motion:no-preference/);
  assert.match(svg, /Step coverage · 0.08 s/);
  assert.match(svg, /Job 2/);
  assert.doesNotMatch(
    svg,
    /Job 3|@keyframes led1|12345678|private-data|github|script|href|url\(|2026-|crew\/project|test-only/i,
  );
  assert.match(svg, /60\.0000000000%\{opacity:0\}80\.0000000000%\{opacity:1\}/);
  assert.equal(
    (await read([...jobs].reverse(), { INPUT_REPLAY: "true" })).svg,
    svg,
  );
});

test("A missing step list or partial attempt leaves a useful summary without a misleading SVG", async () => {
  const input = { INPUT_REPLAY: "true", INPUT_LANGUAGE: "zh" };
  for (const result of [
    await read([], input),
    await read([job(1, 1, 1, { steps: [] })], input),
    await read([job(1, 0, 5)], input),
    await read([job(1, 0, 5, { steps: [] })], input, 101),
    await read(
      [job(1, 0, 5, { steps: [step(1, 3, { completed_at: null })] })],
      input,
    ),
  ]) {
    assert.equal(result.svg, "");
    assert.match(result.markdown, /未生成回放文件/);
  }
  const cancelled = await read(
    [job(1, 0, 5000, { steps: [], conclusion: "cancelled" })],
    input,
  );
  assert.match(cancelled.svg, /步骤覆盖 · 0 秒/);
  assert.doesNotMatch(cancelled.svg, /@keyframes led/);
});

test("The replay size limit applies to merged intervals and leaves totals intact", async () => {
  const input = { INPUT_REPLAY: "true" };
  const parts = Array.from({ length: 2001 }, (_, i) => step(2 * i, 2 * i + 1));
  const run = () => read([job(1, 0, 5000, { steps: parts })], input);
  const big = await run();
  assert.equal(big.svg, "");
  assert.match(big.outputs, /step-coverage-ms=2001/);
  parts.push(step(0, 4));
  const merged = await run();
  assert.match(merged.svg, /Step coverage · 2.003 s/);
  assert.match(merged.outputs, /step-coverage-ms=2003/);
});

test("The replay kit pairs the animated chart with a style-free still for embedded use", async () => {
  const { svg } = await read([job(1, 0, 1000, recorded([0, 1]))], {
    INPUT_REPLAY: "true",
  });
  const files = replayFiles(svg, false);
  assert.deepEqual(Object.keys(files), [
    "pixel-crew.svg",
    "pixel-crew-still.svg",
    "embed.md",
  ]);
  assert.equal(files["pixel-crew.svg"], svg);
  assert.doesNotMatch(
    files["pixel-crew-still.svg"],
    /<style|animation:|@keyframes/i,
  );
  assert.match(files["pixel-crew-still.svg"], /Step coverage · 1 s/);
  assert.match(
    files["embed.md"],
    /prefers-reduced-motion: reduce\)" srcset="pixel-crew-still.svg"/,
  );
  assert.match(files["embed.md"], /img src="pixel-crew.svg"/);
});

test("Both README recipes call the workflow exercised by CI and the guide can omit uploads", () => {
  const load = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  const ci = load(".github/workflows/test.yml");
  const call = ci.match(/^  timeline:\n(?:    .+\n)+/m)?.[0].trimEnd();
  assert.match(
    call,
    /uses: BingGuanqi\/pixel-crew\/\.github\/workflows\/pixel-crew\.yml@[a-f0-9]{40}$/m,
  );
  // CI skips release events. A project copying the snippet chooses its own triggers.
  const example = call.replace(" && github.event_name != 'release'", "");
  const [summary, replay] = example.split("\n    with:\n");
  assert.equal(replay, "      replay: true");
  assert.match(summary, /permissions: \{ actions: read \}/);
  const guide = load("docs/actions.md");
  const block = (s) => "```yaml\n" + s + "\n```";
  assert.equal(guide.split(block(summary)).length - 1, 2);
  for (const [file, language] of [
    ["README.md", ""],
    ["README.zh-CN.md", "\n      language: zh"],
  ]) {
    const options = "    with:\n" + replay + language;
    assert.ok(guide.includes(block(options)), file);
    assert.ok(load(file).includes(block(summary + "\n" + options)), file);
  }
});
