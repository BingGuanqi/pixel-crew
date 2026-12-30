const $ = (id) => document.getElementById(id);
const make = (tag, cls = "", str = "") => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = str;
  return e;
};
const hosted = document.documentElement.hasAttribute("data-hosted");
let incoming = hosted && sharedTarget(location.hash);
const desktop = document.documentElement.hasAttribute("data-desktop");
const languageHint = hosted || desktop ? location.hash.split("/")[0] : "";
if (incoming)
  $("repo").value =
    "https://github.com/" + (incoming.run ? incoming.path : incoming.repo);
let zh =
  languageHint === "#zh" ||
  (languageHint !== "#en" && /^zh/i.test(navigator.language));
const tr = (en, cn) => (zh ? cn : en);
let loadingJobs = false,
  data = null,
  selected = -1,
  problem = "",
  checkedPath = "",
  retryAt = 0,
  busy = false;
const colors = ["#d8edff", "#ffe2ce", "#d1f4e2", "#ebe8fa"];
const labels = () => [
  tr("In flight", "进行中"),
  tr("Needs review", "需关注"),
  tr("Passed", "通过"),
  tr("Other", "其他"),
];
const indexOfRun = (r) =>
  r.status !== "completed"
    ? 0
    : r.conclusion === "success"
      ? 2
      : ["failure", "timed_out", "startup_failure", "action_required"].includes(
            r.conclusion,
          )
        ? 1
        : 3;
const labelsCN = {
  queued: "排队中",
  waiting: "等待中",
  in_progress: "运行中",
  requested: "已请求",
  pending: "待处理",
  success: "成功",
  failure: "失败",
  cancelled: "已取消",
  skipped: "已跳过",
  neutral: "中性",
  action_required: "需操作",
  timed_out: "超时",
  startup_failure: "启动失败",
  stale: "过期",
};
const fmt = (time) =>
  new Date(time).toLocaleString(zh ? "zh-CN" : "en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
const buttons = [0, 1, 2].map((i) => {
  const btn = make("button", "room"),
    label = make("span", "label"),
    scene = make("span", "scene"),
    bg = make("canvas");
  btn.style.setProperty("--paper", colors[i]);
  label.append(make("span"), make("span", "count"));
  room(bg, [1, 2, 0][i]);
  scene.append(bg);
  for (let j = 0; j < 2; j++) {
    const sprite = make("canvas", "person");
    desk(
      sprite,
      [
        [4, 5],
        [2, 3],
        [1, 7],
      ][i][j],
      false,
      0,
    );
    scene.append(sprite);
  }
  btn.append(label, scene);
  $("rooms").append(btn);
  btn.onclick = () => {
    selected = selected === i ? -1 : i;
    paint();
  };
  return btn;
});
avatar($("logo"), 8);
if (incoming) {
  room($("sky"), 1);
  desk($("lead"), 8, false, 0, true);
  desk($("reviewer"), 4, false, 0);
}

// No automatic API retries. The timer only re-enables controls. Both
// manual endpoints use the same anonymous GitHub API allowance.
let wake;
const waiting = () => retryAt > Date.now();
function hold(response) {
  const now = Date.now();
  const { limited, retryAt: deadline } = githubWait(response, now);
  retryAt = Math.max(retryAt, deadline || (limited ? now + 60000 : 0));
  if (waiting()) {
    clearTimeout(wake);
    const resume = () => {
      if (waiting())
        wake = setTimeout(resume, Math.min(retryAt - Date.now(), 2147483647));
      else paint();
    };
    resume();
  }
  return limited;
}
// The office handoff and the public board must refer to the same result.
function resultPath(view, run) {
  return view.target.job
    ? view.target.path
    : view.repo + "/actions/runs/" + run.id + "/attempts/" + run.run_attempt;
}
function paint() {
  document.documentElement.lang = zh ? "zh-CN" : "en";
  $("lang").textContent = zh ? "English" : "中文";
  if (hosted) {
    $("tour").hidden = false;
    $("tour").href = "./" + tr("#en", "#zh");
    $("tour").textContent = tr("← Team replay", "← 工单回放");
  }
  const direct = !!data?.target.run;
  const preview = incoming && !data && !busy && !problem;
  showSharedTarget(preview ? incoming : null);
  document.querySelector("main").classList.toggle("receiving", !!preview);
  $("repo").hidden = !!preview;
  $("editTarget").hidden = !preview;
  $("editTarget").textContent = tr("Change link", "更换链接");
  $("headline").textContent = preview
    ? incoming.run
      ? tr("Review a shared run", "查看分享的构建")
      : tr("Repository CI board", "仓库构建看板")
    : direct
      ? tr("Where did the time go?", "构建时间花在哪？")
      : tr("Which builds need you?", "哪些构建需要你过目？");
  $("list").classList.toggle("single", direct);
  const office = $("office");
  if (direct && office.previousElementSibling !== $("list"))
    $("list").after(office);
  if (!direct && office.nextElementSibling !== document.querySelector(".bar"))
    document.querySelector(".bar").before(office);
  $("rooms").hidden = direct || !!preview;
  $("privacy").hidden = !!preview;
  $("state").parentElement.hidden = !!preview && !waiting();
  $("example").hidden = $("sample").hidden = !!preview;
  $("branch").hidden = direct;
  $("preview").hidden = direct;
  $("example").disabled = busy || waiting();
  $("example").textContent = tr("Inspect a real run", "查看一次真实构建");
  $("repo").placeholder = tr(
    "owner/repo, run or job URL",
    "owner/repo、运行或作业链接",
  );
  $("repo").setAttribute(
    "aria-label",
    tr(
      "Public GitHub repository, run, attempt or job URL",
      "公开 GitHub 仓库、运行、重跑或作业链接",
    ),
  );
  $("go").textContent = busy ? tr("Checking…", "查询中…") : tr("Check", "查询");
  $("sample").textContent = tr("Check Pixel Crew", "查看 Pixel Crew");
  $("go").disabled = $("sample").disabled = busy || waiting();
  $("preview").disabled = busy;
  $("repo").readOnly = busy;
  $("branch").disabled = busy;
  $("privacy").textContent = tr(
    "Public only. Job links open the original attempt. Only the repo and requested IDs go to GitHub’s API. No sign-in or polling.",
    "仅限公开仓库。作业链接会定位到原始批次。只向 GitHub API 发送仓库名和所查编号，不带登录凭据，不在后台刷新。",
  );
  $("more").textContent = tr(
    "Run the full Pixel Crew office ↗",
    "启动完整的 Pixel Crew 办公室 ↗",
  );
  $("note").textContent = tr(
    "Read-only · No AI calls",
    "只读查看 · 不调用模型",
  );
  if (hosted) paintBadge();
  $("office").hidden = !data;
  if (!data) $("office").open = false;
  const pinned = direct
    ? "https://github.com/" + resultPath(data, data.rows[0])
    : "";
  $("officeTitle").textContent = direct
    ? tr("Review this attempt in Pixel Crew", "把这次运行交给本地办公室")
    : tr("Assign this repository to the QA lead", "交给本地办公室的质量主管");
  $("officeNote").textContent = direct
    ? tr(
        "Use Node.js 24+ or 22.x from 22.13.0 to open this attempt, then click Inspect jobs. Already running? Paste this exact link under New job → GitHub Actions. You decide whether to dispatch a review.",
        "用 Node.js 24 及以上或 22.13.0 起的 22.x 运行下方命令，打开后点「查看作业」。办公室已启动时，可在「派发任务 → GitHub Actions」粘贴这条链接。查看后再决定是否派单。",
      )
    : tr(
        "Use Node.js 24+ or 22.x from 22.13.0. A separate local office checks public runs every three minutes. Open its printed URL, then select Create report. No model required. Stop with Ctrl+C.",
        "使用 Node.js 24 及以上或 22.13.0 起的 22.x。独立办公室每三分钟查询公开运行记录。打开终端打印的网址，点「生成简报」。无需模型，按 Ctrl+C 停止。",
      );
  $("attemptURL").hidden = !direct;
  $("attemptURL").textContent = pinned;
  $("command").setAttribute(
    "aria-label",
    tr("Local launch command", "本地启动命令"),
  );
  const launch = desktop
    ? "node office/cli.mjs "
    : "npx https://github.com/BingGuanqi/pixel-crew/releases/download/v" +
      officeVersion +
      "/pixel-crew.tgz ";
  if (desktop)
    $("officeNote").prepend(
      tr(
        "From the extracted Pixel Crew folder. ",
        "请在解压后的 Pixel Crew 文件夹里操作。",
      ),
    );
  $("command").value = data
    ? launch +
      (direct ? "--review " + pinned + " --open" : "--github " + data.repo)
    : "";
  $("copyCommand").textContent = tr("Copy command", "复制命令");
  $("preview").textContent = tr("Snapshot PNG", "生成状态图");
  $("heading").textContent = problem
    ? tr("Previous results", "上次结果")
    : tr("Preview snapshot", "预览状态图");
  $("explain").textContent = tr(
    "Includes all branches and outcomes from this check, regardless of filters. The image stays on your device.",
    "汇总本次查询的全部分支和运行结果，不受筛选影响。图片只在本机生成。",
  );
  $("hideLabel").textContent = tr("Hide repository name", "隐藏仓库名");
  $("save").textContent = tr("Download PNG", "下载 PNG");
  $("dismiss").textContent = tr("Close", "关闭");
  $("all").textContent = direct
    ? tr("Check latest runs", "查看最近运行")
    : tr("All runs", "全部记录");
  $("all").disabled = direct && (busy || waiting());
  if (direct) $("all").removeAttribute("aria-pressed");
  else $("all").setAttribute("aria-pressed", selected === -1);
  $("branch").setAttribute("aria-label", tr("Branch", "分支"));
  if ($("branch").options.length)
    $("branch").options[0].text = tr("All branches", "所有分支");
  const rows = (data?.rows || []).filter(
    (r) => !$("branch").value || r.head_branch === $("branch").value,
  );
  const otherCount = rows.filter((run) => indexOfRun(run) === 3).length;
  $("others").hidden = direct || (!otherCount && selected !== 3);
  $("others").setAttribute("aria-pressed", selected === 3);
  $("others").textContent = labels()[3] + " · " + otherCount;
  buttons.forEach((btn, i) => {
    const matches = rows.filter((r) => indexOfRun(r) === i);
    btn.querySelector(".label span").textContent = labels()[i];
    btn.querySelector(".count").textContent = data ? matches.length : "—";
    btn.disabled = !data;
    btn.setAttribute("aria-pressed", selected === i);
    if (i === 0)
      btn
        .querySelectorAll(".person")
        .forEach((sprite, k) =>
          desk(
            sprite,
            4 + k,
            k < matches.filter((r) => r.status === "in_progress").length,
            0,
          ),
        );
  });
  document.querySelector(".bar").hidden = !data?.rows.length;
  $("list").replaceChildren();

  const errors = {
    input: tr(
      "Enter owner/repo or a public github.com repository, run, attempt or job URL.",
      "请输入 owner/repo 或 GitHub 公开仓库、运行、重跑或作业链接。",
    ),
    mismatch: tr(
      "The response did not match this run. Open the original on GitHub.",
      "返回记录与指定运行不一致，请查看 GitHub 原页。",
    ),
    absent: tr(
      "Run unavailable. Check the run number, attempt and public access.",
      "无法读取运行记录，请核对运行编号、重跑批次和公开访问权限。",
    ),
    missing: tr(
      "Repository unavailable. Check spelling and public access.",
      "仓库不可用，请核对拼写及公开访问权限。",
    ),
    limit: tr(
      "GitHub denied the request or reached its API limit. Try later.",
      "GitHub 拒绝了请求或已达调用上限，请稍后再试。",
    ),
    network: tr(
      "Could not load GitHub Actions. Check your network and retry.",
      "未能读取 GitHub Actions，请检查网络后重试。",
    ),
  };
  const state = $("state");
  state.classList.toggle("warning", Boolean(problem));
  state.textContent = busy
    ? loadingJobs
      ? tr("Reading jobs…", "正在读取任务明细…")
      : tr("Checking GitHub…", "正在查询 GitHub…")
    : errors[problem] ||
      (data
        ? ""
        : tr("Start with a public repository", "选择一个公开仓库开始"));
  if (problem && problem !== "input") {
    const link = make(
      "a",
      "",
      tr("Open Actions on GitHub ↗", "在 GitHub 查看运行记录 ↗"),
    );
    link.href = "https://github.com/" + checkedPath;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    state.append(" ", link);
  }
  if (waiting()) {
    state.classList.add("warning");
    state.append(
      make(
        "div",
        "wait",
        tr("Retry after ", "建议重试时间 ") +
          fmt(retryAt) +
          tr(" · Checks paused", " · 查询已暂停"),
      ),
    );
  } else if (retryAt && !busy) {
    state.append(
      make("div", "wait", tr("Ready to check again", "可以重新查询")),
    );
  }
  if (data) {
    const label =
      problem || (busy && !loadingJobs)
        ? tr("Previous results · ", "上次结果 · ")
        : "";
    state.append(
      make(
        "div",
        "",
        label + data.repo + " · " + tr("Checked ", "查询于 ") + fmt(data.at),
      ),
    );
  }
  const otherHint =
    otherCount || selected === 3
      ? tr(
          " Other includes cancelled and skipped runs.",
          "「其他」包含已取消或跳过的运行。",
        )
      : "";
  $("hint").textContent = direct
    ? tr(
        "The office link keeps this exact attempt, even when comparing two attempts.",
        "即使对比两次结果，交给办公室的链接仍指向本次。",
      )
    : data
      ? tr(
          "Latest " +
            data.rows.length +
            " runs across branches (up to 50). Pick a room to filter or open a run on GitHub." +
            otherHint,
          "最近 " +
            data.rows.length +
            " 条跨分支记录（最多 50 条）。点工位筛选，点记录打开 GitHub 原页。" +
            otherHint,
        )
      : tr(
          "Try the Pixel Crew repository or enter your own. Each room filters real workflow runs.",
          "可查询 Pixel Crew 自身或你的公开仓库。每间办公室按真实运行状态筛选。",
        );
  if (!data) {
    if (!problem && !busy) {
      const example = make(
        "button",
        "retryExample",
        tr("Explore a real retry →", "看看一次真实重跑 →"),
      );
      example.onclick = () => {
        $("repo").value =
          "https://github.com/BingGuanqi/pixel-crew/actions/runs/52577082744/attempts/2";
        check();
      };
      $("hint").append(" ", example);
    }
    return;
  }
  for (const run of rows) {
    const group = indexOfRun(run);
    if (selected !== -1 && selected !== group) continue;
    const a = make("a", "run");
    a.href =
      "https://github.com/" +
      data.repo +
      "/actions/runs/" +
      run.id +
      (Number.isSafeInteger(run.run_attempt)
        ? "/attempts/" + run.run_attempt
        : "");
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    const raw = run.conclusion || run.status;
    const tag = make(
      "span",
      "badge",
      zh && Object.hasOwn(labelsCN, raw)
        ? labelsCN[raw]
        : raw.replaceAll("_", " "),
    );
    tag.style.setProperty("--paper", colors[group]);
    const copy = make("span", "copy");
    copy.append(
      make("b", "title line", run.display_title || run.name || String(run.id)),
      make(
        "span",
        "meta line",
        [
          run.name,
          run.head_branch,
          run.event,
          "#" + run.run_number,
          positive(run.run_attempt)
            ? tr("Attempt ", "第 ") + run.run_attempt + tr("", " 次")
            : "",
        ]
          .filter(Boolean)
          .join(" · "),
      ),
    );
    a.append(tag, copy, make("span", "meta", fmt(run.updated_at) + " ↗"));
    $("list").append(a);
    if (positive(run.run_attempt)) addDetails(run);
  }
  if (!$("list").children.length)
    $("list").append(
      make("div", "line run", tr("No matching runs", "没有匹配的运行记录")),
    );
}
async function request(path) {
  const response = await fetch("https://api.github.com/repos/" + path, {
    credentials: "omit",
    referrerPolicy: "no-referrer",
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(18000),
  });
  if (response.ok) hold(response);
  return response;
}
function addDetails(run) {
  const view = data,
    box = make("section", "details");
  $("list").append(box);
  const button = make("button", "inspect");
  const draw = () => {
    box.replaceChildren(button);
    const result = view.hidden.has(run.id) ? null : view.details.get(run.id);
    button.disabled =
      result === "pending" ||
      (!view.details.get(run.id)?.jobs && (waiting() || busy));
    button.textContent =
      result === "pending"
        ? tr("Reading jobs…", "读取中…")
        : result === "error" || result === "limit" || result === "mismatch"
          ? tr("Retry job check", "重试查询")
          : result
            ? tr("Hide jobs", "收起任务")
            : tr("Inspect jobs", "查看任务明细");
    button.setAttribute("aria-expanded", !!result);
    if (result === "limit")
      box.append(
        make(
          "span",
          "line",
          tr(
            "GitHub limited the job check. The run list is unchanged.",
            "作业明细查询已限流。运行列表保持不变。",
          ),
        ),
      );
    if (result === "mismatch")
      box.append(
        make(
          "span",
          "line",
          tr(
            "Could not verify the jobs for this attempt. Open the original run.",
            "无法核对该批次的任务明细，请查看原记录。",
          ),
        ),
      );
    if (result === "error")
      box.append(
        make(
          "span",
          "line",
          tr(
            "Jobs unavailable. Check GitHub or try later.",
            "未能读取任务，请查看 GitHub 或稍后重试。",
          ),
        ),
      );
    if (!result?.jobs) return;
    const jobs = result.jobs;
    if (view.target.job) {
      const selectedJob = jobs.find((j) => j.id === view.target.job);
      if (selectedJob) {
        const focus = jobLink(view.repo, run, selectedJob, "line linkedJob");
        focus.prepend(tr("Linked job · ", "链接指定的作业 · "));
        const label = selectedJob.conclusion || selectedJob.status;
        focus.append(
          " · ",
          zh && Object.hasOwn(labelsCN, label) ? labelsCN[label] : label,
        );
        box.append(focus);
      } else
        box.append(
          make(
            "strong",
            "line",
            tr(
              "Linked job missing from this list. Check the original job on GitHub.",
              "列表中未找到指定作业，请打开 GitHub 原始作业核对。",
            ),
          ),
        );
    }
    const spans = jobSpans(jobs);
    const job = view.target.job;
    if (!problem && !busy && (!job || jobs.some((j) => j.id === job))) {
      const link = hosted && boardLink(resultPath(view, run));
      if (link) box.append(sharePanel(link));
      if (run.status === "completed")
        box.append(graphicPanel(result, spans, link));
    }
    const passed = jobs.filter((j) => j.conclusion === "success");
    const failed = jobs.filter((j) => indexOfRun(j) === 1);
    const cancelled = jobs.filter((j) => j.conclusion === "cancelled");
    const other =
      jobs.length - passed.length - failed.length - cancelled.length;
    const counts = tr(
      "Attempt " +
        run.run_attempt +
        " · " +
        passed.length +
        " passed · " +
        failed.length +
        " need review · " +
        cancelled.length +
        " cancelled",
      "第 " +
        run.run_attempt +
        " 次 · 通过 " +
        passed.length +
        " · 需关注 " +
        failed.length +
        " · 取消 " +
        cancelled.length,
    );
    box.append(
      make(
        "strong",
        "line",
        counts + (other ? tr(" · Other ", " · 其他 ") + other : ""),
      ),
    );

    if (!failed.length && indexOfRun(run) === 1)
      box.append(
        make(
          "span",
          "line",
          tr(
            "No failed job in these results. Check GitHub’s run annotations for the cause.",
            "这些任务中未见失败项，请打开 GitHub 运行页面核对原因。",
          ),
        ),
      );
    for (const job of cancelled) runnerCheck(box, view, run, job);
    compareAttempts(box, view, run, result);
    drawLanes(box, view.repo, run, result, spans);
    const rest = make("details");
    if (jobs.length > failed.length + cancelled.length) {
      rest.append(make("summary", "", tr("More job details", "更多任务明细")));
    }
    for (const job of jobs) {
      const target =
        indexOfRun(job) === 1 || job.conclusion === "cancelled" ? box : rest;
      const a = jobLink(view.repo, run, job, "line");
      const status = job.conclusion || job.status;
      const state =
        zh && Object.hasOwn(labelsCN, status) ? labelsCN[status] : status;
      const note = earlierJob(job)
        ? tr(" · Earlier result", " · 早期结果")
        : job.conclusion === "cancelled" && !job.steps?.length
          ? tr(" · No steps reported", " · 无步骤记录")
          : "";
      target.append(a, make("span", "line", state + note));
      for (const step of job.steps || []) {
        if (indexOfRun(step) === 1 || step.conclusion === "cancelled") {
          const label =
            zh && Object.hasOwn(labelsCN, step.conclusion)
              ? labelsCN[step.conclusion]
              : step.conclusion;
          target.append(
            make(
              "span",
              "line",
              label + " · " + step.number + ". " + step.name,
            ),
          );
        }
      }
    }
    if (rest.children.length) box.append(rest);
    if (result.total_count > result.jobs.length)
      box.append(
        make(
          "span",
          "line",
          tr("Showing only the first 100 jobs.", "只检查前 100 个任务。"),
        ),
      );
  };
  draw();
  button.onclick = async () => {
    if (view.details.get(run.id)?.jobs) {
      if (!view.hidden.delete(run.id)) view.hidden.add(run.id);
      draw();
      return;
    }
    if (waiting() || busy || view.details.get(run.id) === "pending") return;
    view.details.set(run.id, "pending");
    draw();
    const hadWait = !!retryAt;
    await loadJobs(view, run);
    if (view === data && box.isConnected && !hadWait && !retryAt) draw();
    else paint();
  };
}

async function loadJobs(view, run, destination = view.details) {
  if (retryAt && !waiting() && !problem) retryAt = 0;
  try {
    const res = await request(
      view.repo +
        "/actions/runs/" +
        run.id +
        "/attempts/" +
        run.run_attempt +
        "/jobs?per_page=100",
    );
    if (!res.ok) {
      const limited = hold(res);
      if (view === data) destination.set(run.id, limited ? "limit" : "error");
      return;
    }
    const result = await res.json();
    if (!validJobs(run, result)) {
      destination.set(run.id, "mismatch");
      return;
    }
    destination.set(run.id, result);
  } catch {
    destination.set(run.id, "error");
  }
}

async function check() {
  if (busy || waiting()) return;
  const target = runTarget($("repo").value);
  if (incoming && target?.path !== incoming.path) forgetLink();
  const same =
    !!target && data?.target.path.toLowerCase() === target.path.toLowerCase();
  const branch = same ? $("branch").value : "";
  const clear = () => {
    data = null;
    selected = -1;
    $("branch").replaceChildren();
  };
  if (!same) clear();
  problem = "";
  retryAt = 0;
  if (!target) {
    problem = "input";
    paint();
    return;
  }
  const { repo, path } = target;
  checkedPath = target.run ? path : repo + "/actions";
  busy = true;
  paint();
  try {
    async function metadata(endpoint) {
      const res = await request(endpoint);
      if (!res.ok) {
        if (res.status === 404) clear();
        problem = hold(res)
          ? "limit"
          : [403, 404].includes(res.status)
            ? target.run
              ? "absent"
              : "missing"
            : "network";
        return;
      }
      return { item: await res.json() };
    }
    let attempt = target;
    if (target.job) {
      const job = await metadata(repo + "/actions/jobs/" + target.job);
      if (!job) return;
      attempt = jobAttempt(target, job.item);
      if (!attempt) {
        clear();
        problem = "mismatch";
        return;
      }
      if (waiting()) {
        problem = "limit";
        return;
      }
    }
    const result = await metadata(
      attempt.path + (target.run ? "" : "?per_page=50"),
    );
    if (!result) return;
    const body = result.item;
    if (target.run && !matchesRun(attempt, body)) {
      clear();
      problem = "mismatch";
      return;
    }
    const rows = target.run ? [body] : body.workflow_runs;
    if (
      !Array.isArray(rows) ||
      rows.some((r) => !positive(r?.id) || typeof r.status !== "string")
    )
      throw Error();
    $("branch").replaceChildren(new Option("", ""));
    for (const branch of new Set(
      rows.map((r) => r.head_branch).filter(Boolean),
    ))
      $("branch").add(new Option(branch, branch));
    if (branch && rows.some((r) => r.head_branch === branch))
      $("branch").value = branch;
    data = {
      target,
      repo,
      rows,
      at: Date.now(),
      details: new Map(),
      runnerNotes: new Map(),
      previous: new Map(),
      collapsed: new Set(),
      hidden: new Set(),
    };
    if (target.run) {
      loadingJobs = true;
      data.details.set(body.id, "pending");
      paint();
      if (waiting()) data.details.delete(body.id);
      else await loadJobs(data, body);
    }
  } catch {
    problem = "network";
  } finally {
    loadingJobs = false;
    busy = false;
    paint();
  }
}
$("copyCommand").onclick = async () => {
  const cmd = $("command").value;
  if (!cmd) return;
  try {
    await navigator.clipboard.writeText(cmd);
    if (cmd === $("command").value)
      $("copyCommand").textContent = tr("Copied", "已复制");
  } catch {
    $("command").select();
    $("copyCommand").textContent = tr(
      "Selected · copy manually",
      "已选中，请手动复制",
    );
  }
};
function updateFragment() {
  history.replaceState(
    null,
    "",
    (zh ? "#zh" : "#en") + (incoming ? "/" + sharedPath(incoming) : ""),
  );
}
function forgetLink() {
  incoming = null;
  updateFragment();
}
if (hosted) {
  $("editTarget").onclick = () => {
    forgetLink();
    paint();
    $("repo").select();
  };
  $("repo").oninput = () => {
    if (!incoming) return paintBadge();
    forgetLink();
    paint();
  };
  // Opening another shared link in the same tab is a fragment navigation.
  // Replace any previous results without submitting a second query.
  window.addEventListener("hashchange", () => {
    if (sharedTarget(location.hash) || incoming) location.reload();
  });
}
$("lang").onclick = () => {
  zh = !zh;
  if (hosted) updateFragment();
  paint();
};
$("all").onclick = () => {
  if (data?.target.run) {
    $("repo").value = data.repo;
    check();
    return;
  }
  selected = -1;
  paint();
};
$("others").onclick = () => {
  selected = selected === 3 ? -1 : 3;
  paint();
};
$("branch").onchange = paint;
$("example").onclick = () => {
  $("repo").value =
    "https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1";
  check();
};
$("sample").onclick = () => {
  $("repo").value = "BingGuanqi/pixel-crew";
  check();
};
document.querySelector("form").onsubmit = (e) => {
  e.preventDefault();
  check();
};
paint();
