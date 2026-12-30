// The public project takes the same path as a pasted manifest.
function handoffPage() {
  const release = parseManifest(bundledProject, "package.json");
  const repo = "https://github.com/BingGuanqi/pixel-crew";
  const tour = add(document.querySelector("header"), "a", "");
  tour.id = "tour";
  $("lang").before(tour);
  const room = $("boss");
  room.width = 256;
  room.height = 84;
  const example = add(document.querySelector(".pair"), "section", "");
  example.id = "example";
  slots[0].before(example);
  const heading = add(example, "h2", "");
  const icon = add(heading, "canvas", "");
  icon.setAttribute("aria-hidden", "true");
  avatar(icon, 8);
  const label = add(heading, "span", "");
  const task = add(example, "p", "");
  const row = add(example, "div", "", "bar");
  const use = add(row, "button", "");
  use.id = "useProject";
  const source = add(row, "a", "");
  source.href = repo + "/blob/v" + release.version + "/package.json";
  source.target = "_blank";
  source.rel = "noopener noreferrer";
  function titleForReview(file) {
    const side = title(inputs[1] ? 1 : 0);
    return (
      side + " · " + (file === release ? label.textContent : describe(file))
    );
  }
  const feedback = add(document.querySelector("footer"), "a", "");
  feedback.href = repo + "/issues/new?template=feedback.md";
  feedback.target = "_blank";
  feedback.rel = "noreferrer noopener";
  const next = add($("handoff"), "div", "", "next");
  const action = add(next, "a", "");
  action.target = "_blank";
  action.rel = "noreferrer noopener";
  const note = add(next, "p", "");
  use.onclick = () => {
    replaceInput(0, release);
    $("briefJump").click();
  };
  return () => {
    const start = !inputs.some(Boolean);
    feedback.textContent = text(
      "Give feedback on GitHub ↗",
      "在 GitHub 反馈 ↗",
    );
    example.hidden = !start;
    if (start) row.append(source);
    slots[1].hidden = start;
    use.disabled = issues.includes("loading");
    $("swap").hidden = start;
    $("clear").hidden = start && !issues.some(Boolean);
    document.title = text(
      "Pixel Crew · Project handoff",
      "Pixel Crew · 项目交接单",
    );
    tour.textContent = text("← Job replay", "← 工单回放");
    tour.href =
      (document.documentElement.hasAttribute("data-desktop")
        ? "review.html"
        : "./") + (zh ? "#zh" : "#en");
    document.querySelector(".kicker").textContent = text(
      "LOCAL REVIEW / package.json",
      "本机核对 / package.json",
    );
    $("privacy").textContent = text(
      "No uploads · No saved inputs",
      "不上传、不保存输入文件",
    );
    $("heading").textContent = text(
      "Review a project handoff",
      "验收项目交接单",
    );
    $("intro").textContent = text(
      "Check launch, test and build scripts by name. Approve the checklist or draft a follow-up. Files stay in this tab. No scripts run or models are called.",
      "按名称核对启动、检查和构建脚本，批准交接或生成跟进任务。文件只在本页处理，不执行脚本，不调用模型。",
    );
    label.textContent = "Pixel Crew · v" + release.version;
    task.textContent = text(
      "The project declares start and test. Is there a build script? Flag anything you need to ask about.",
      "这个项目声明了 start 和 test。它有构建脚本吗？把拿不准的事项标成「需跟进」。",
    );
    use.textContent = text("Review Pixel Crew →", "核对 Pixel Crew →");
    source.textContent = text("See source ↗", "查看原文 ↗");
    if (!start && !inputs[1] && !issues[1]) {
      $("afterTitle").textContent = text(
        "Compare another version",
        "对比另一版本",
      );
      $("afterHint").textContent = text(
        "Optional · Add another package.json to compare changes.",
        "可选 · 再放一份 package.json，对比变更。",
      );
    }
    const file = inputs[1] || inputs[0];
    if (file && !issues.some(Boolean)) {
      $("briefOrigin").textContent = titleForReview(file);
      if (file === release) $("briefOrigin").append(" · ", source);
    }
    // Light only the desks whose cards contain a recognized script name.
    skyline(room);
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    [1, 5, 8].forEach((face, i) => {
      const card = $("roles").children[i];
      deskSprite(sprite, face, !!card?.querySelector("code"));
      room.getContext("2d").drawImage(sprite, 18 + 78 * i, 9);
    });
    action.href =
      repo +
      (zh ? "/blob/main/README.zh-CN.md#先跑一张真实工单" : "#quick-start");
    action.textContent = text("Run the local office ↗", "启动本地办公室 ↗");
    note.textContent = text(
      "Download your review here. To delegate, copy the draft into a new job. Nothing transfers automatically.",
      "在这里下载验收单。需要派单时，把草稿复制到本地办公室的新任务中。不会自动同步。",
    );
  };
}
