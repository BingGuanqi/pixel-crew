// Used both to preview the handoff and to filter the actual evidence array.
export function receivesReceipt(department, recipient, owner) {
  return department
    ? recipient === 0 || owner === recipient || owner === 0
    : recipient === 4 || owner === recipient || owner < 2;
}

export function dispatchPlan(team, department, useTools, sourceId) {
  const groups = new Map();
  const receipts = useTools
    ? team.flatMap((a, i) => a.tools.map((tool) => ({ i, tool })))
    : [];
  if (sourceId && useTools) receipts.unshift({ i: 0, tool: "source" });

  let base = 0,
    extra = 0;
  team.forEach((a, i) => {
    const model = a.model.trim();
    const key = JSON.stringify([a.provider, model]);
    if (!groups.has(key))
      groups.set(key, {
        key,
        provider: a.provider,
        model,
        people: [],
        base: 0,
        extra: 0,
      });
    const group = groups.get(key);
    const calls = department && i === 0 ? 2 : 1;
    const revision = department || i >= 2 ? 1 : 0;
    base += calls;
    extra += revision;
    group.base += calls;
    group.extra += revision;
    group.people.push({
      agent: a,
      index: i,
      // A department lead calls again after the workers. In the five-person
      // flow, a tool receipt cannot reach a step that has already finished.
      receipts: receipts.filter(
        (r) => (department || r.i <= i) && receivesReceipt(department, i, r.i),
      ),
    });
  });
  return { base, extra, groups: [...groups.values()] };
}
