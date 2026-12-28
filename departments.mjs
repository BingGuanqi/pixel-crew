export function organize(s) {
  if (s.departments) return false;
  const staff = s.staff;
  s.departments = [
    ["ops", "经营调度部", 1],
    ["dev", "技术研发部", 2],
    ["media", "内容创作部", 3],
    ["qa", "质量保障部", 4],
  ].map(([id, name, n]) => ({ id, name, lead: "staff-" + n }));
  for (const a of staff)
    a.department =
      {
        "staff-2": "dev",
        "staff-3": "media",
        "staff-4": "qa",
        "staff-5": "qa",
      }[a.id] || "ops";
  const add = (n, id, role, name, avatar, instructions) => {
    const base = staff.find((a) => a.id === "staff-" + n);
    if (!base || staff.some((a) => a.name === name)) return;
    staff.push({ ...base, id, role, name, avatar, instructions, revision: 1 });
  };
  const reviewer = staff.find((a) => a.id === "staff-5");
  if (
    reviewer?.name === "代码评审员" &&
    !staff.some((a) => a.name === "代码审查 A")
  ) {
    reviewer.name = "代码审查 A";
    reviewer.role = "代码审查";
  }
  add(
    5,
    "review-b",
    reviewer?.role,
    "代码审查 B",
    6,
    "独立核对变更影响、测试和历史问题闭环，标明证据缺口。",
  );
  add(
    2,
    "dev-member",
    "研发工程师",
    "研发工程师 B",
    7,
    "核实本地代码基线、工作树和研发进度，区分计划和实现。",
  );
  add(
    3,
    "media-member",
    "视频审核",
    "视频审核",
    0,
    "检查成片记录、打包和发布状态，列出发布前核验项。",
  );
  repair(s);
  return true;
}
export function repair(s) {
  for (const d of s.departments) {
    const group = s.staff.filter((a) => a.department === d.id);
    if (!group.some((a) => a.id === d.lead)) d.lead = group[0]?.id || null;
  }
}
export function validRoute(s, did, team) {
  const d = s.departments.find((x) => x.id === did);
  return (
    d &&
    d.lead &&
    team?.length >= 2 &&
    team.length <= 5 &&
    team[0].id === d.lead &&
    team.every((x) =>
      s.staff.some((a) => a.id === x.id && a.department === did),
    )
  );
}
