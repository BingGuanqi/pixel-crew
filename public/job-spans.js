// A failed-only retry can carry over successful jobs with new IDs and
// attempt numbers but their original times. Exclude a span only when its
// recorded finish predates creation of the new job record.
export function earlierJob(job) {
  return (
    job.run_attempt > 1 &&
    job.status === "completed" &&
    job.conclusion !== "skipped" &&
    Date.parse(job.completed_at) < Date.parse(job.created_at)
  );
}

// Use only closed spans. A cancellation may include runner allocation
// time. The chart describes API timestamps, never billable runner time.
export function jobSpans(jobs) {
  const lanes = [];
  const events = [];
  for (const job of jobs) {
    if (
      job.status !== "completed" ||
      job.conclusion === "skipped" ||
      earlierJob(job)
    )
      continue;
    const start = Date.parse(job.started_at),
      end = Date.parse(job.completed_at);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start)
      continue;
    lanes.push({ job, start, end, length: end - start });
    events.push([start, 1], [end, -1]);
  }
  if (!lanes.length) return null;
  lanes.sort(
    (a, b) => a.start - b.start || b.length - a.length || a.job.id - b.job.id,
  );
  const start = lanes[0].start;
  // Adjacent spans with equal concurrency form a single period. An
  // instantaneous job has no duration and cannot split an uncovered gap.
  const phases = [],
    durations = [0, 0, 0];
  let previous = start,
    active = 0,
    peak = 0,
    peakAt = null;
  for (const [time, delta] of events.sort((a, b) => a[0] - b[0])) {
    if (time > previous) {
      // Only count nonempty intervals, after all events at the same
      // timestamp. An instantaneous handoff cannot raise the peak.
      if (active > peak) {
        peak = active;
        peakAt = previous - start;
      }
      const level = Math.min(2, active);
      durations[level] += time - previous;
      if (phases.at(-1)?.level === level) phases.at(-1).end = time;
      else phases.push({ level, start: previous, end: time });
    }
    active += delta;
    previous = time;
  }
  const gaps = phases
    .filter((p) => p.level === 0)
    .map(({ start: from, end: to }) => {
      // Prefer a job of positive duration when a point shares a boundary.
      const boundary = (key, at) => {
        const index = lanes.findIndex((l) => l[key] === at && l.length);
        return index >= 0 ? index : lanes.findIndex((l) => l[key] === at);
      };
      return {
        from: from - start,
        to: to - start,
        length: to - from,
        before: boundary("end", from),
        after: boundary("start", to),
      };
    })
    .sort((a, b) => b.length - a.length || a.from - b.from);
  return {
    start,
    elapsed: previous - start,
    peak,
    peakAt,
    overlap: durations[2],
    solo: durations[1],
    gap: durations[0],
    phases,
    gaps,
    longest: Math.max(...lanes.map((x) => x.length)),
    lanes,
  };
}
