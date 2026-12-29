import test from "node:test";
import assert from "node:assert/strict";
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
    "timed=3\nwindow-ms=100000\noverlap-ms=64000\nsolo-ms=36000\ngap-ms=0\n",
  );
  assert.match(markdown, /3\/6 jobs timed/);
  const rows = markdown.split("\n").filter((line) => line.startsWith("| "));
  assert.equal(rows.length, 5);
  for (const row of rows.slice(2)) {
    assert.equal(row.split("|").length, 5);
    assert.match(row, /[█·]{9}`<br>/);
  }
  assert.match(markdown, /Job 2 ran alone for the final \*\*35 s/);
  assert.match(markdown, /2<br>Cancelled .*1 → 100 s .*99 s/);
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
  assert.match(zh.markdown, /单独运行了 \*\*35 秒/);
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
  assert.doesNotMatch(subset.markdown, /ran alone|Longest gap|No timed job/);
  assert.match(subset.outputs, /solo-ms=\ngap-ms=\n$/);
});

test("Distinguish no data from a genuine zero-length job", async () => {
  const missing = await read([
    job(1, 4000, 2000),
    job(2, 0, 50, { completed_at: null }),
  ]);
  assert.equal(
    missing.outputs,
    "timed=0\nwindow-ms=\noverlap-ms=\nsolo-ms=\ngap-ms=\n",
  );
  assert.match(missing.markdown, /No completed job/);
  const instant = await read([
    job(1, 0, 0, { conclusion: "unexpected | status" }),
  ]);
  assert.equal(
    instant.outputs,
    "timed=1\nwindow-ms=0\noverlap-ms=0\nsolo-ms=0\ngap-ms=0\n",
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
    "timed=1\nwindow-ms=78000\noverlap-ms=0\nsolo-ms=78000\ngap-ms=0\n",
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
