// Only wait for a quota reset when the response actually exhausted it.
// A reset on a bucket with remaining requests is not a retry instruction.
export function githubWait(response, now) {
  if (!response.ok && ![403, 429, 503].includes(response.status))
    return { limited: false, retryAt: 0 };
  const header = (name) => response.headers?.get(name)?.trim() || "";
  const retry = response.ok ? "" : header("retry-after");
  const reset = header("x-ratelimit-reset");
  const exhausted = header("x-ratelimit-remaining") === "0";
  const times = [];
  if (/^\d+$/.test(retry)) times.push(now + Number(retry) * 1000);
  else if (retry.endsWith(" GMT")) times.push(Date.parse(retry));
  if (exhausted && /^\d+$/.test(reset)) times.push(Number(reset) * 1000);
  const retryAt = Math.max(
    0,
    ...times.filter((t) => Number.isSafeInteger(t) && t > now && t < 8.64e15),
  );
  const limited =
    (response.ok && exhausted) ||
    response.status === 429 ||
    (response.status === 403 && (exhausted || retryAt > 0));
  return { limited, retryAt };
}
