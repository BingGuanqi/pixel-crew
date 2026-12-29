// Match only GitHub repository, run, job and attempt URLs. Rebuild API paths
// from the identifiers so no pasted query string or fragment leaves the page.
const positive = (n) => Number.isSafeInteger(n) && n > 0;
export function runTarget(input) {
  if (typeof input !== "string") return null;
  const value = input.trim();
  const match =
    /^(https:\/\/github\.com\/)?([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_.-]{1,100})(?:\/actions\/runs\/([1-9]\d*)(?:\/attempts\/([1-9]\d*)|\/job\/([1-9]\d*))?)?\/?(?:[?#].*)?$/i.exec(
      value,
    );
  if (!match || /\/\.{1,2}$/.test(match[2])) return null;
  const [, prefix, repo, run, attempt, job] = match;
  if (!prefix && (run || /[?#]/.test(value))) return null;
  if ([run, attempt, job].some((id) => id && !positive(+id))) return null;
  if (job)
    return {
      repo,
      run: +run,
      job: +job,
      path: repo + "/actions/runs/" + run + "/job/" + job,
    };
  const path =
    repo +
    "/actions/runs" +
    (run ? "/" + run + (attempt ? "/attempts/" + attempt : "") : "");
  return { repo, path, run: Number(run || 0), attempt: Number(attempt || 0) };
}

// Job URLs do not contain an attempt number. Resolve it from the job
// metadata before reading the run, even if there is already a newer retry.
export function jobAttempt(target, item) {
  const origin = runTarget(item?.html_url);
  if (
    !target.job ||
    item?.id !== target.job ||
    item.run_id !== target.run ||
    origin?.path.toLowerCase() !== target.path.toLowerCase() ||
    !positive(item.run_attempt)
  )
    return null;
  return runTarget(
    "https://github.com/" +
      target.repo +
      "/actions/runs/" +
      target.run +
      "/attempts/" +
      item.run_attempt,
  );
}

export function matchesRun(target, row) {
  return (
    !target.job &&
    !!row &&
    row.id === target.run &&
    positive(row.run_attempt) &&
    (!target.attempt || row.run_attempt === target.attempt) &&
    typeof row.repository?.full_name === "string" &&
    row.repository.full_name.toLowerCase() === target.repo.toLowerCase()
  );
}

export function validJobs(run, result) {
  const jobs = result?.jobs;
  return (
    Array.isArray(jobs) &&
    jobs.length <= 100 &&
    (result.total_count === undefined ||
      (Number.isSafeInteger(result.total_count) &&
        result.total_count >= jobs.length)) &&
    new Set(jobs.map((j) => j?.id)).size === jobs.length &&
    jobs.every(
      (j) =>
        positive(j?.id) &&
        j.run_id === run.id &&
        j.run_attempt === run.run_attempt &&
        Array.isArray(j.steps ?? []),
    )
  );
}
