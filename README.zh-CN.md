# Pixel Crew

[English](README.md) · [快速启动](#先跑一张真实工单) · [桌面包](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-desktop.zip) · [技能](#回放技能)

**在本地像素办公室当总经理。** 组长拆单，Codex CLI 和 Claude Code 并行处理。点开工位看回执，由你批准或退回。

**[▶ 免安装验收实录 · 15 秒](https://bingguanqi.github.io/pixel-crew/#zh)** · [查看回执](#实录复盘) · [Issue 派单](https://bingguanqi.github.io/pixel-crew/issue.html#zh) · [工具回放](https://bingguanqi.github.io/pixel-crew/tools.html#zh) · [公开 CI](https://bingguanqi.github.io/pixel-crew/actions.html#zh)

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/shift-zh-still.svg"><img src="docs/shift-zh.svg" alt="质量主管拆单，两名审查员并行工作，主管复核。点图打开交互实录。" width="720"></picture>](https://bingguanqi.github.io/pixel-crew/#zh)

## 先跑一张真实工单

**[同屏看 Codex CLI 和 Claude Code 工作](https://bingguanqi.github.io/pixel-crew/sessions.html#zh)** · 每份 JSONL 一个像素工位，最多四个。点工位看哪些工具请求还没收到结果。日志留在浏览器里，可下载空白看板离线用。

<details>
<summary>给 README 拍一张工位合照</summary>

点上面的链接打开日志，选择「工位合照」，勾选工位并预览。把下载的 `pixel-crew.png` 和 README 放在同一目录，粘贴复制的 Markdown 即可。默认不带链接，可选跳转到空白办公室。

![工位 A 和 B 各有两次工具请求收到结果，均无未配对请求](docs/session-photo-zh.png)

合照只取工位字母和计数。上图来自隔离环境里实际运行的 Codex CLI 和 Claude Code，使用固定的本地模型响应。配对只表示收到结果，也包含工具执行失败的情况。合照已在 Pages 和最新源码中提供，v0.26.0 下载包尚未包含。

</details>

**[免安装验收交接单](https://bingguanqi.github.io/pixel-crew/handoff.html#zh)** · 点「核对 Pixel Crew」或拖入自己的 `package.json`。试试「构建 → 需跟进 → 生成跟进任务」，也可核对三项后批准并下载。文件留在浏览器里，不执行脚本，不调用模型。

**启动本地办公室** · **Node.js 24+ 或 22.x（从 22.13 起）** · 首单无需密钥。Windows 用 `npx.cmd`。

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew.tgz --open
```

点 **生成快照 → 生成工作单**。核对 `start` 和 `test`，再点「跳到验收 ↓」和「批准完成」。只读自带项目的清单，不执行脚本，也不调用模型。

**没装 Node.js？** [下载工具箱](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-desktop.zip)，完整解压后打开 `START-HERE.html`，可离线查看四个会话工位，或把一份日志做成 README 动画。

![首次启动的总经理室。生成快照在四个部门上方，派发任务在页面右上角。](docs/first-office-zh.png)

**先看看三个人怎么分工。** 批准后打开「任务记录 → 预览分工」，核对主管和两名审查员的输入。每人可选 Codex CLI、Claude Code 或 HTTP 模型。预览不调用模型，测试或派发可能收费。

<details>
<summary>首单图解 · 核对快照、验收、预览分工</summary>

在总经理室上方点「生成快照」。第一次用自带项目即可。确认是 `pixel-crew`，启动时间留空，点「生成工作单」。

先核对[自带项目的清单](https://github.com/BingGuanqi/pixel-crew/blob/v0.26.0/package.json)。脚本名是 `start` 和 `test`，列出 `test` 只说明项目声明了这个脚本。点右上方「跳到验收 ↓」会定位到操作区，点「批准完成」后才会建立对比基准。

![任务详情里的脚本名和三个开发依赖，批准完成在交付内容下方。](docs/first-check-zh.png)

验收后打开「任务记录」，选「编辑草稿」让[一名员工写交接说明](docs/setup.md#从快照派一张单)，或点「预览分工」查看[组长和两名审查员的任务](#复现首页协作流程)。打开草稿和预览都不调用模型。

点「核对模型与输入 ↓」查看发送内容。看到「未找到 codex」时可[为本单换模型](docs/setup.md#第一张模型工单)。只看流程就点「取消」。

![质量主管带两名审查员，预计调用四次，返工另加三次。底部可核对输入、取消或确认派发。](docs/first-plan-zh.png)

**下一单交给谁？** 个人交接沿用已验收的脚本名。团队审查在执行时读取最新清单。

<picture><source media="(max-width: 600px)" srcset="docs/first-mobile-zh.png"><img src="docs/first-team-zh.png" alt="编辑草稿预计调用模型一次。预览分工可查看三人协作计划，预计四次，返工另加三次。"></picture>

</details>

<details>
<summary><strong>换成自己的 Node.js 项目</strong> · 沿用原办公室</summary>

按 Ctrl+C 停止原服务，在含有 `package.json` 的目录运行

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew.tgz --project . --open
```

核对项目名和版本，再点「生成快照」。如果首页有其他工单，进入「派发任务 → 项目快照」。清单读取失败时点「查看原因」，修复后点「重新检查」，不会自动派单。首次验收后可对比同一目录、同一包名的变更。原项目的历史工单仍在，交接草稿只使用当前项目已验收的脚本名。

</details>

[配置一名员工](docs/setup.md#第一张模型工单) · [多人协作](#复现首页协作流程) · [排查指南](docs/help.md#中文排查指南) · [安装、停止与升级](#安装与升级)

**下一单** · [接入本机模型](docs/setup.md#本机模型) · [从 Issue 派单](#从-github-issue-派单) · [查 CI](#让质量主管跟进-github-actions) · [制作 README 动画](https://bingguanqi.github.io/pixel-crew/tools.html#zh/readme)

## 实录复盘

**一名审查员没看到合稿，你会批准吗？** 任务是用两行写出启动脚本名和验收步骤。点下面任一阶段，直接看当时的工位。

[主管派单](https://bingguanqi.github.io/pixel-crew/#zh/assign) → [A 和 B 并行审查](https://bingguanqi.github.io/pixel-crew/#zh/parallel) → [主管复核](https://bingguanqi.github.io/pixel-crew/#zh/review) → [我来验收](https://bingguanqi.github.io/pixel-crew/#zh/decide)

> The startup script is `start`.<br>
> Click Create snapshot → Run → Approve.

<details>
<summary><picture><img src="docs/qa-a.png" width="36" align="absmiddle" alt=""></picture> <strong>审查员 A</strong> · 核对启动脚本</summary>

[当时的项目清单](https://github.com/BingGuanqi/pixel-crew/blob/v0.3.0/package.json#L5-L8)列出了 `start` 和 `test`。A 核对了启动脚本名。这次检查没有运行脚本。

</details>

<details>
<summary><picture><img src="docs/qa-b.png" width="36" align="absmiddle" alt=""></picture> <strong>审查员 B</strong> · 还在等合稿</summary>

> The combined onboarding tip was not supplied.

派单人给出了「生成快照 → 生成工作单 → 批准完成」的操作顺序。B 能核对第二行，但还没看到合稿，无法确认全文是否只有两行。

</details>

<details>
<summary><picture><img src="docs/qa-lead.png" width="36" align="absmiddle" alt=""></picture> <strong>质量主管</strong> · 已交付</summary>

主管收到了两份回复，核对了合稿内容和行数。三份工具回执来自同一次快照。[查看四次调用的分工和时间](docs/handoff.md#一张质量保障部工单)。

</details>

<details>
<summary><picture><img src="docs/qa-boss.png" width="36" align="absmiddle" alt=""></picture> <strong>你来拍板</strong> · 批准还是退回？</summary>

**只验收两行提示，可以批准。** 脚本名和操作顺序都对，主管也核对了 B 当时看不到的完整两行。

**如果要证明启动成功，就退回补证。** 同一份脚本清单读三次，也不能证明脚本运行过。需要补充启动记录。

实录停在人工验收前。[你还想看到什么证据？](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md) 反馈公开可见，请勿粘贴私人数据。

</details>

[下载离线实录 · 内含 v0.22.0 启动命令 ↓](https://github.com/BingGuanqi/pixel-crew/releases/download/tour-v1.0.0/pixel-crew-tour.html) · [自己派这张单](#复现首页协作流程)

## 从 GitHub Issue 派单

**[免安装起草 Issue 工单](https://bingguanqi.github.io/pixel-crew/issue.html#zh)** · 粘贴公开 Issue 链接，或点「读取 Pixel Crew #1」。只勾选 Scope，补充一条验收要求，再复制草稿。分享链接只预填仓库和编号，对方点读取后才向 GitHub 请求最新原文。

在本机办公室选 **派发任务 → GitHub Issue**，预览同一条 Issue，再用草稿替换任务目标。试用这条[键盘导航需求](https://github.com/BingGuanqi/pixel-crew/issues/1)时可直接点「填入 Pixel Crew #1 → 预览」。两处预览都不调用模型。

**这次交付** · 团队提出了滑块快捷键方案，指出跳转后可能丢失焦点，并给出验收步骤。我们在本机验收了方案，原 Issue 依然开放。

<details>
<summary>看派单草稿、模型输入和交付时间</summary>

![Issue 标题、可编辑目标、质量主管、两位审查员和返工调用次数](docs/issue-zh.png)

1. 核对和编辑引文。预览时从 GitHub 匿名读取标题和正文，不读评论，不导入 PR。长文会标明截断。
2. 打开 **核对模型与输入**。默认由质量主管拆单，两位审查员并行工作，主管复核方案和验收步骤。预计调用 4 次，返工再加 3 次。质量保障部人数不足时，草稿默认改为单人交付。
3. 工具默认关闭。先检查已挂载的技能并删去敏感信息，点 **确认派发** 后才会把任务发给选定模型。**批准完成** 只记录本地验收结果，不会在 GitHub 回帖或关闭 Issue。

**方案中的一项验收步骤**　滑块定位到 13 毫秒。按住 Shift，依次按右、左、左，预期读数为 34、13、5 毫秒，焦点始终留在滑块上。

这张工单调用了 4 次 Codex CLI，耗时 84.733 秒，其中两人并行 29.388 秒。项目工具关闭，未实现或测试快捷键。

</details>

## 复现首页协作流程

先为参与员工[配置模型](docs/setup.md#第一张模型工单)，再点击「派发任务」选择模板。可先修改目标、检查员工和通道，再确认派发。

<details>
<summary>查看模板分工、调用次数与返工成本</summary>

| 模板 | 默认分工 | 预计模型调用 | 自动返工一次另加 |
| --- | --- | ---: | ---: |
| 新手指引 | 质量主管和两名审查员 | 4 次 | 3 次 |
| 项目交接清单 | 研发组长和一名工程师 | 3 次 | 2 次 |

确认后，模型会收到项目清单回执，调用可能产生费用。请先核对已选技能和工具。若模板不可用，请检查项目的 package.json 是否可读，以及组长和所需组员是否都只开启了项目清单工具。

点「本单换模型」可为一名员工或同组员工临时换模型。返工沿用本单选择，员工默认配置不变。可在草稿里[实测模型、查看每名员工接收哪些回执](docs/setup.md#派单前核对)。实测与工单分别发起。模型通道可能重试，预计调用次数不能用来限定费用。

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="docs/office.png">
  <img src="docs/tour-zh.gif" alt="组长拆分任务，两名员工并行工作，总经理查看工具回执和交付内容。">
</picture>

</details>

### 让员工协作

点击员工查看分工、耗时和回执。下面是另一张工单的记录，团队用四次模型调用核对了启动说明和验收步骤。

<details>
<summary>对照员工电脑和主管交付</summary>

| 员工电脑 | 组长交付 |
| --- | --- |
| ![员工电脑](docs/desk.png) | ![交付结果](docs/review.png) |

1. 在「员工管理」中配置员工姓名、部门、模型和技能。默认选择 Codex CLI，使用前需要单独安装和登录。点击「实测此模型」可验证当前线路。
2. 点击部门牌，选择「交给组长」，勾选组员，写明交付要求。组长拆分任务，成员并行处理，组长复核。自动复核未通过时返修一次。
3. 点击人物查看本人的分工、时间线、工具回执和交付内容。电脑画面来自真实任务事件，不采集系统桌面。
4. 在「任务记录」核对交付内容，批准完成或写明退回意见。原单和返工单可互相追溯。

</details>

[配置模型和技能](docs/setup.md#第一张模型工单) · [接入调度计划](docs/setup.md#接入本地计划) · [查看排队顺序](docs/setup.md#本地队列)

### 哪些工作是同时进行的？

首页的新人提示工单耗时 **62.567 秒**，两人并行 **33.677 秒**。用浏览器打开[离线回放器](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html)，选择「审查员 B」可查看重叠时段。这张匿名时间表里，**A** 是质量主管，**B** 是审查员 A，**C** 是审查员 B。

<details>
<summary>4 次模型调用 · 交付用时 62.567 秒 · 并行 33.677 秒</summary>

```text
A  +####+............+####+
B  .....+############+.....
C  .....+############+.....
```

每行代表一名员工。`#` 全段调用 · `+` 部分时段调用 · `.` 无调用。下表从工单开始计时，单位为秒。

| 调用 | 开始 | 结束 | 耗时 |
| --- | ---: | ---: | ---: |
| A1 | 0.002 | 14.141 | 14.139 |
| B1 | 14.144 | 47.825 | 33.681 |
| C1 | 14.147 | 47.824 | 33.677 |
| A2 | 47.826 | 62.565 | 14.739 |

并行时间只统计至少两次调用同时进行的时段，重叠部分只算一次。交付用时不含排队和人工验收。

</details>

<details>
<summary><strong>退回后，员工到底改了什么？</strong> · 对照一次真实返工</summary>

另一张工单里，质量保障部列出了两个脚本。退回时要求保留第一行，再说明回执能否证明脚本运行过。

```diff
 Scripts start, test
+The receipts do not show whether either script was run.
```

员工按要求补了一行，说明现有回执无法证明脚本执行过。如果验收条件是成功启动，还需要实际运行记录。这张工单仍待人工验收。

退回两次后，可以[直接对照初版和第三版](docs/handoff.md#三版交付如何验收)，检查中途有没有漏掉要求。翻看历史不调用模型。

[查看交付截图](docs/revision-zh.png) · [核对两轮调用并复现返工](docs/handoff.md#验收返工单)

</details>

<details>
<summary>把协作记录导出到 README 或评审单</summary>

**把你的工位动画放进 README。** 打开[离线回放器](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html)，点 **README ↓**。可直接试用上面的实录，也可以载入自己的匿名回执。[下载动画、静态图和嵌入代码](docs/handoff.md#制作工位动画)

[![质量保障部的真实工单，四次模型调用，两名审查员并行](docs/replay-zh.svg)](docs/handoff.md#一张质量保障部工单)

[查看静态 PNG](docs/timing-zh.png) · [按时间和分工逐项核对](docs/handoff.md#回放一次交接)

打开已交付的模型工单，展开「协作时间图」。悬停看起止时间，点色条跳到调用开始的时刻。用「‹」「›」逐个查看交接点。姓名旁的字母和导出表里的代号一致。回放只读已有回执，不会重新请求模型。

**想把时间表贴进 GitHub？** 在「协作时间图」里展开「预览匿名 Markdown」，检查后复制或下载 `.md`。粘贴到自己的 README 或评审草稿即可折叠显示，无需上传图片。不会自动发布。

展开「预览匿名回放 SVG」即可下载动图，放进自己的 README。需要静态图时，点「预览匿名时间图 PNG」。两种格式均使用固定角色和字母，只保留相对时间和数量。分享前请检查预览。

点「代码审查 B」跳到第 14.147 秒，此时两名审查员都在工作。点两次「质量主管」，从拆单跳到合稿。

[办公室静态图](docs/office.png) · [并行工位](docs/replay-desks-zh.png) · [导入自己的回执](docs/handoff.md#离线回放器) · [对比两次交付](docs/handoff.md#对比两次交付)

</details>

## 回放技能

**哪次工具调用等得最久？** 在 Codex 或 Claude Code 里用[同一个技能](https://github.com/BingGuanqi/pixel-crew/tree/main/tools/trace/pixel-crew-replay)分析会话。需要 Node.js 24，无需启动办公室。

[公开实录](docs/tool-replay.svg)中最长的一次搜索等了 36 毫秒，全程都有其他请求在等。那[哪类工具单独等得最久？](#生成等待时间卡片)

### 在 Claude Code 中回放

<details>
<summary>安装插件、回放七次调用或卸载</summary>

在终端运行以下命令，将本仓库添加为插件来源，安装 Claude Code 插件。仅含一个技能，不注册钩子或 MCP 服务。

```sh
claude plugin install pixel-crew-replay --marketplace BingGuanqi/pixel-crew
```

新开 Claude Code 会话，输入

```text
/pixel-crew-replay 用内置公开实录找出等待最久的一次调用。多条请求同时等待了多久？
```

<details>
<summary>在会话中安装、检查或卸载 Claude Code 插件</summary>

也可以在 Claude Code 中输入 `/plugin install pixel-crew-replay --marketplace BingGuanqi/pixel-crew`。本仓库[自带插件目录](https://github.com/BingGuanqi/pixel-crew/blob/main/.claude-plugin/marketplace.json)。在终端用 `claude plugin details pixel-crew-replay` 检查技能。若有同名命令，使用 `/pixel-crew-replay:pixel-crew-replay`。

移除插件和本仓库的插件来源时，在终端运行

```sh
claude plugin uninstall pixel-crew-replay@pixel-crew
claude plugin marketplace remove pixel-crew
```

</details>

</details>

### 用 Codex 分析工具等待

<details>
<summary>安装技能，用同一段实录试跑</summary>

在 Codex 中粘贴安装指令。

```text
$skill-installer 请从 https://github.com/BingGuanqi/pixel-crew/tree/main/tools/trace/pixel-crew-replay 安装技能
```

下一轮输入

```text
$pixel-crew-replay 用内置公开实录找出等待最久的一次调用。多条请求同时等待了多久？
```

</details>

### 生成等待时间卡片

<details>
<summary>查看每类工具单独等了多久，导出 SVG</summary>

[![106 毫秒内，单条请求等了 39 毫秒，多条同时等待 51 毫秒，没有配对请求在等的时间为 16 毫秒。单独等待最长的是终端，23 毫秒。](docs/waits-zh.svg)](docs/waits-zh.svg)

**终端单独等了 23 毫秒。** 搜索合计 11 毫秒，读取合计 5 毫秒。一共 39 毫秒只有一条配对请求在等。即使是两次搜索一起等，也算多条。单独等待不代表整个任务被阻塞。

使用回放技能时，可以直接要求「用内置公开实录生成中文静态卡片」。也可以在[源码 ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip)解压后的根目录运行

```sh
node tools/trace/pixel-crew-replay/scripts/replay.mjs --card --zh --example
```

将 `--example` 换成带引号的本地 JSONL 路径即可分析自己的记录。静态图只含分类和汇总数字，无法还原逐次调用时间线。分享前请先检查生成的 `pixel-crew-waits.svg`，再把图片插入 README。已有同名文件时不会覆盖。

</details>

### 使用自己的会话

指定一份本地 Codex CLI 或 Claude Code 的 JSONL 文件，不要把日志粘贴进对话。脚本在本机计算，助手会看到汇总数字和工具分组。也可以要求生成中文 SVG 动画，图中含全部配对请求的分组和相对时间，分享前请先检查。

## 给会话做一张动图

**[用 Codex CLI 或 Claude Code 会话制作 GitHub README 动画](https://bingguanqi.github.io/pixel-crew/tools.html#zh/readme)**。可先试下方实录，也可选本地 JSONL。亮屏表示工具还在等结果。工位下方是各组总次数，曲线是当前等待数。

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/tool-replay.svg"><img src="docs/tool-motion.svg" alt="7 次调用，峰值 3 个请求等待结果，重叠 51 毫秒"></picture>](https://bingguanqi.github.io/pixel-crew/tools.html#zh)

这 106 毫秒来自 Claude Code 在本地固定响应下读取公开文件的记录。第 13 毫秒，1 次读取和 2 次搜索在等结果，所以 3 个请求只点亮 2 个工位。[静态峰值图](docs/tool-replay.svg)

**放进自己的仓库。** 检查数据和 Markdown 后下载 ZIP，把两张 SVG 放在 README 旁，粘贴 `embed.md` 的内容。开启减少动态效果时会显示静态图。两张图都含所有工位的工具分类、相对时间和排除数，筛选不会隐藏数据。导入自己的文件后可勾选点图回放。链接超过 1,800 个字符时，嵌入代码会改为说明如何用原图回放。

**[在浏览器里打开自己的记录](https://bingguanqi.github.io/pixel-crew/tools.html#zh/open)**。选择 Codex CLI 或 Claude Code 的 JSONL 文件，或可回放的 SVG。页面在浏览器内解析文件，不上传日志。点「重叠时间」跳到首次并行，再点工位看各组等待了多久。

**分享给同事。** 展开「检查并分享回放链接」，逐行检查再复制链接或 Markdown。链接包含所有工位的工具分类、相对起止毫秒数和排除记录数，筛选不会隐藏数据。知道链接的人都能还原这份时间表，链接也可能留在浏览历史里。链接超过 1,800 个字符时，请导出完整的可回放 SVG。

**离线使用。** [下载工具回放 1.3.1](https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-tools.html)，在浏览器中打开。点「查看 7 次调用实录」或选择一份本地 JSONL，再点「生成 GitHub README 配图 → 动画 SVG → 检查嵌入的全部数据」。

<details>
<summary>终端命令和键盘操作</summary>

**检查一次跳转。** 点「峰值请求数」定位到 13 毫秒，此时有 3 个请求等待结果。点「› 下一时间点」跳到 34 毫秒，还剩 2 个。想改进键盘操作？[用同一段实录参与开发](CONTRIBUTING.md#工具回放入门)。

**用终端生成。** 在空目录中运行，换成自己的会话路径。需要 Node.js 24，Windows 请用 `npx.cmd`。

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-motion.tgz --zh ./session.jsonl
```

命令在当前目录创建 `pixel-crew-motion.svg` 并打印 Markdown，不覆盖已有文件。也可以[下载独立脚本](https://github.com/BingGuanqi/pixel-crew/releases/download/tools-v1.3.1/pixel-crew-motion.mjs)，断网运行 `node pixel-crew-motion.mjs --zh ./session.jsonl`。在路径前加 `--inspect` 可只查看分组、起止毫秒数和排除数量。

**请勿分享原始日志。** 本页的动画按 12 秒循环，开启减少动态效果时改用单独的峰值图。图片包含所有配对请求的分类和相对时间，即使筛选过工位。时间含排队、记录延迟和失败请求。核对后再把 SVG 放在 README 旁，粘贴配套 Markdown。工具不会自动发布。

</details>

<details>
<summary><strong>怎样给开启减少动态效果的读者显示静态图？</strong></summary>

有些浏览器嵌入 SVG 后仍会播放动画。网页 ZIP 已附静态图。若使用离线版，可给同一份会话分别导出「峰值图」和「动画 SVG」。核对内容后，把两张图放到 README 旁并粘贴这段代码。

```html
<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="pixel-crew-tools.svg">
  <img src="pixel-crew-motion.svg" alt="等待结果的工具请求">
</picture>
```

</details>

<details>
<summary><strong>在哪里找日志？如何跟随正在写入的会话？</strong></summary>

**[会话办公室](https://bingguanqi.github.io/pixel-crew/sessions.html#zh)** 支持同时跟随多个文件。也可以从桌面包的 `START-HERE.html` 或本机办公室的「我的工作流」打开。页面隐藏时暂停检查。快照只读一次，停止跟随后保留最后一次读数。每个工位独立配对，重复导入的快照会分别计数。清空或离开页面后需要重新选择文件。

**跟随正在写入的日志。** 在支持本地文件访问的桌面浏览器中，点「跟随 JSONL」选择文件，或拖到该框内。页面可见时约每 2 秒检查一次。亮灯表示日志里还没看到结果，工具可能已经停止。点「停止并回放」释放文件，只回放已配对的调用。没有跟随按钮时，可用普通打开读取一次，更新后重新选择文件。

![3 次已配对，终端和读取工位各有 1 次请求未见结果](docs/tool-follow-zh.png)

*将上方公开实录分批写入文件。截图时已有 3 次调用配对，终端和读取工位各有 1 次请求未见结果。*

**分享回放。** 展开「生成 GitHub README 配图 → 可回放 SVG → 检查嵌入的全部数据」。图片在 GitHub 上静态显示，同时保留所有工具分类和相对区间，包括筛选后隐藏的请求。核对后把文件放在 README 同目录，粘贴配套 Markdown。拿到 SVG 原图的人可用工具回放拖动时间轴。截图和默认导出的峰值图不能重新载入。

**用自己的会话。** 选择一份原始 `.jsonl` 文件。请勿上传、提交或分享会话原件。

- Codex CLI 默认存放在 `~/.codex/sessions/年/月/日/rollout-*.jsonl`。按调用编号配对 `response_item` 中的函数、自定义工具请求和对应输出。
- Claude Code 默认存放在 `~/.claude/projects/<项目>/*.jsonl`。按编号配对助手的 `tool_use` 和用户记录中的 `tool_result`。

点「最长等待」查看单次请求，点亮屏工位筛选同类工具。数字表示当前等待数和该类总数。至少两个请求同时待返回时，重叠时间只累计一次。区间包含排队与记录延迟，也可能是失败结果。未配对的记录不计入时间，页面会提示排除数量。

仅支持上述记录格式，最大 32 MiB，最多 2,000 次工具请求。可以预览并下载整份记录的 SVG，配合 Markdown 放进自己的 README。导出使用固定分类、次数和相对时间。分享前请核对这些信息是否适合公开。[反馈兼容性问题](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report-zh.yml)时只需说明 CLI 版本、浏览器和现象。

</details>

## 让质量主管跟进 GitHub Actions

[![打开 Pixel Crew 构建看板](docs/ci.svg)](https://bingguanqi.github.io/pixel-crew/actions.html#zh/repo/BingGuanqi/pixel-crew)

点击徽章，再点「查询」，查看本仓库最近 50 次运行。想给自己的项目加一个？[生成 README 徽章](docs/actions.md#添加仓库看板徽章)。

**把 CI 做成 README 动画。** 点图后选「查询 → 生成 README 动画」，也可以往[看板](https://bingguanqi.github.io/pixel-crew/actions.html#zh)粘贴自己的公开运行链接。[下载双图并复制嵌入代码](docs/actions.md#生成-readme-动画)，无需修改工作流。

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/ci-board-zh-still.svg"><img src="docs/ci-board-zh.svg" alt="CI 步骤回放"></picture>](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52505506788/attempts/1)

这次构建跨度 440 秒。彩条标出步骤覆盖的时段，有 243 秒没有步骤记录。

**重跑通过后，怎样让同事看到之前取消的 Mac 作业？** 打开[取消的作业](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652)或[通过的重跑](https://bingguanqi.github.io/pixel-crew/actions.html#zh/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613)，点「查询」。展开「分享此作业」可[复制看板链接或 Markdown](docs/actions.md#分享指定批次)，保留原来选中的作业。

打开 [Actions 看板](https://bingguanqi.github.io/pixel-crew/actions.html#zh)，粘贴公开运行或作业链接，选定要核对的那次重跑。[查看中文操作步骤](docs/actions.md#用像素办公室查看-github-actions)。

<details>
<summary>给自己的工作流加上像素时间线</summary>

[<picture><source media="(prefers-reduced-motion: reduce)" srcset="docs/ci-replay-zh-still.svg"><img src="docs/ci-replay-zh.svg" alt="三项任务跨度 192 秒，步骤覆盖 175 秒，跨任务步骤重叠 87 秒。"></picture>](docs/actions.md#生成像素回放图)

灰色是任务跨度，彩色是有记录的步骤。把下面的任务加在已有工作流的 `jobs:` 下，与 `test` 同级。把 `needs: test` 换成你的任务 ID，矩阵测试只填一次。

```yaml
  timeline:
    needs: test
    if: ${{ !cancelled() }}
    permissions: { actions: read }
    uses: BingGuanqi/pixel-crew/.github/workflows/pixel-crew.yml@fce19e827e26687b7f741ac53391a18d87180123
    with:
      replay: true
      language: zh
```

登录 GitHub，打开 **Actions → 这次运行 → Summary**，点「下载像素回放、静态图和 README 片段」。附件保留 7 天。解压后将两张 SVG 放到 README 同级目录，再粘贴 `embed.md` 的内容。公开前先检查时间信息。

单独运行一次 Ubuntu 任务，可能消耗 Actions 分钟数。[只生成摘要](docs/actions.md#生成像素回放图) · [查看工作流](https://github.com/BingGuanqi/pixel-crew/blob/fce19e827e26687b7f741ac53391a18d87180123/.github/workflows/pixel-crew.yml)

</details>

<details>
<summary><strong>CI · 重叠 89 秒，三项测试就一起跑了 89 秒吗？</strong></summary>

下表用[第 159 次运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649)的公开时间戳重建。生成报告时，时间线任务还在运行，发布检查已跳过。

**3/5 项有时间记录** · 跨度 192 秒 · 重叠 89 秒

| 任务 | 开始 → 结束 | 耗时 |
| --- | :---: | ---: |
| [1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601745)<br>成功 | `█████····`<br>0 → 91 秒 | 91 秒 |
| [2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594600929)<br>成功 | `█████████`<br>2 → 192 秒 | 190 秒 |
| [3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601673)<br>成功 | `████·····`<br>5 → 69 秒 | 64 秒 |

步骤覆盖 **175 秒** · 跨任务步骤重叠 87 秒 · 无步骤覆盖 17 秒

部分步骤的时间超出所属任务的起止范围，仅统计范围内的部分。

单项运行 103 秒 · 计时空档 0 秒

并行峰值 · **3 项** · +5 秒 · [任务 1](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601745)、[任务 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594600929)、[任务 3](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594601673)

[任务 2](https://github.com/BingGuanqi/pixel-crew/actions/runs/52551454649/job/162594600929) 在记录结束前单独运行了 **101 秒**。

仅统计本次尝试。未结束的任务（含本报告）、已跳过或缺少时间的任务不计入。两项或更多任务的记录重叠时只统计一次。记录时长可能包含等待。

**三项同时跑了 64 秒。** Windows 先启动，macOS 在第 2 秒加入，Ubuntu 从第 5 秒跑到第 69 秒。89 秒统计的是至少两项同时运行的时间。第 91 秒 Windows 结束后，只剩下 macOS。

[给自己的工作流加上这张时间线](docs/actions.md#在运行摘要里看并行耗时)，无需模型或本地安装。

</details>

<details>
<summary>检查取消的作业，或持续跟进仓库</summary>

**Mac 真跑了 15 分钟测试吗？** [下载 v0.26.0 随附的看板](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-actions.html)，用浏览器打开，点「看看一次真实重跑 → 对比上次 · 第 1 次 → 核对执行机」。[查看为什么 901 秒的任务没有步骤记录](docs/actions.md#对比两次运行)。

**手里有作业链接？** 粘贴到看板，点「查询」。试试同一次运行中[取消的 Mac 作业](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162874110652)和[重跑通过的作业](https://github.com/BingGuanqi/pixel-crew/actions/runs/52632484283/job/162882484613)。即使后来重跑过，原链接仍会打开原来的批次。[查看作业链接用法](docs/actions.md#用作业链接定位批次)

**算算构建耗时**　在同一个看板点「查看一次真实构建」。[查看 440 秒里的两段空档](docs/actions.md#看一次运行的耗时) 无需安装或登录。

**只核验这一次。** 在看板展开「把这次运行交给本地办公室」。办公室已启动时，在「派发任务 → GitHub Actions」粘贴链接。[查看作业并起草核验单](docs/actions.md#交给质量主管)，确认后再决定是否调用模型。

**持续跟进仓库。** 装好兼容的 Node.js 版本，把下面的仓库名换成你的公开仓库，也可以直接查看 Pixel Crew 的真实构建记录。

```sh
npx https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew.tgz --github BingGuanqi/pixel-crew
```

打开终端打印的网址，点击「生成简报」→「生成工作单」→「批准完成」。失败记录会进入质量主管的待核对列表。默认每三分钟读取公开状态，不调用模型。每个仓库都有独立的数据目录。[查看实际工单及数据范围](docs/actions.md#交给质量主管)

**构建红了，哪一步失败了？** 在办公室内[查看单次运行并起草核验单](docs/actions.md#查看单次运行)，看一条工作流失败却没有失败测试步骤的真实记录。

| 想先试什么 | 从这里开始 |
| --- | --- |
| 给 CI 加一张时间线 | [复制五行摘要配置](docs/actions.md#生成像素回放图) · [这次运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52505506788)中，Windows 结束和 Mac 启动之间有 211 秒空档。 |
| 看 GitHub Actions 并行耗时 | [下载单文件看板](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-actions.html) · 粘贴公开运行链接。[定位最长空档](docs/actions.md#看一次运行的耗时) · [29 秒交接录像](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.6.0/pixel-crew-qa-zh-CN.mp4) |
| 在 PR 里检查脚本和依赖 | [一次检查多个子项目](docs/actions.md#在-pr-里看清单变化)，按文件查看脚本和依赖的变化。[查看真实运行](https://github.com/BingGuanqi/pixel-crew/actions/runs/52504552164)，无需安装办公室或配置模型。 |

</details>

## 上次验收后，项目改了什么？

在 Node 项目目录给启动命令加上 `--project .`，生成并批准第一张快照。修改项目后，在总经理室点「对比快照」，或从「派发任务」再次生成项目快照。可以看新增、修改、移除的脚本和依赖，回看基准，或下载 Markdown 报告。全程无需模型。

<details>
<summary>对比项目清单，或生成跟进任务</summary>

**交付后项目又改了？** 验收可比较的项目快照时，办公室会重读 `package.json`。如果启动脚本从 `start` 改成 `dev`，可以核对变化后[生成最新快照](docs/setup.md#验收前核对当前项目)，再给员工派单。核对不调用模型。

**先试一份文件。** 打开 [Compare 1.4](https://github.com/BingGuanqi/pixel-crew/releases/download/compare-v1.4.0/pixel-crew-compare.html)，任选一侧粘贴 [v0.26.0 清单](https://github.com/BingGuanqi/pixel-crew/blob/v0.26.0/package.json)，点「项目交接单」。你会看到 `start`、`test` 和 3 个开发依赖，构建栏未匹配常用名称。下载前可预览 Markdown，里面只列常用脚本名、对应的 `pre` 和 `post` 名称、数量、核对事项和你的选择。工具不会执行脚本。放入两份文件时，「新版交接单」始终取自新版一侧，不受变更筛选影响。

**只追问构建方式。** 在「构建」选「需跟进」，点「生成跟进任务」，复制到对应项目办公室的「交办目标」。草稿只包含需跟进项，不会自动发送。逐项确认后，把三项都标为「已核对」，再点「批准交接」下载 Markdown。批准只记录你对当前交接单的判断，不会批准办公室里的工单。更换被验收的文件会重置选择，即使版本号相同。

**直接用 GitHub 上的文件试一次**　用浏览器打开[离线对比工具](https://github.com/BingGuanqi/pixel-crew/releases/download/compare-v1.4.0/pixel-crew-compare.html)，分别复制 [v0.2.0](https://github.com/BingGuanqi/pixel-crew/blob/v0.2.0/package.json) 和 [v0.4.0](https://github.com/BingGuanqi/pixel-crew/blob/v0.4.0/package.json) 的 `package.json` 全文，点两侧的「粘贴 JSON」。每次用 **Ctrl+Enter** 或 **⌘+Enter** 确认。应能看到一项依赖声明有修改，名称为 `lucide-static`。误选锁文件时，可以恢复上一份。

按名称搜索，或点「新增」「修改」「移除」筛选。下载筛选结果会包含**所有页面**中匹配的条目名，点「重置」可恢复完整报告。清单留在本页，分享报告前请检查条目名是否私密。

对比 Pixel Crew [v0.2.0 与 v0.4.0](https://github.com/BingGuanqi/pixel-crew/compare/v0.2.0...v0.4.0)，会发现依赖名没变，但 `lucide-static` 从 `^1.96.0` 改为了 `1.96.0`。对比只覆盖 scripts、dependencies、devDependencies 的直接声明，不检查锁文件或实际安装版本。旧版快照缺少指纹，升级后需重新生成并验收一次。

</details>

## 安装与升级

需要 **Node.js 24 及以上版本，或 22.13.0 起的 22.x 版本**。第一张项目快照无需账号、模型或密钥。切换启动方式前，先按 Ctrl+C 停止旧服务。

<details>
<summary>选择安装包、启动与保留已有工单</summary>

| 下载方式 | 打开哪个办公室 |
| --- | --- |
| [桌面 ZIP · v0.26.0](https://github.com/BingGuanqi/pixel-crew/releases/download/v0.26.0/pixel-crew-desktop.zip) | 与 npx 共用 `~/.pixel-crew/`。附带 `START-HERE.html` 离线指南。 |
| [源码 ZIP · main](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip) | 对应 **Code → Download ZIP**。每个解压目录独立使用 `.data/`，删除目录前请先备份。 |

**两种 ZIP 都可以直接启动**。完整解压后，Windows 双击 `Start.cmd`，macOS 双击 `Start.command`，Linux 运行 `sh Start.command`。启动脚本会在浏览器中打开本机地址。无需安装 npm 依赖或构建。

脚本未签名。若系统阻止启动，请先检查文件，确认可信后在解压目录手动运行。桌面版用 `node office/cli.mjs`，源码版用 `node cli.mjs --data .data`。

**[用 npx 启动](#先跑一张真实工单)** · 重启时，npm 可能仍需联网。需要离线使用时，请提前下载上面的 ZIP。桌面版和 npx 默认读取同一个数据目录。

**Windows** · 在命令提示符或 PowerShell 里，把命令开头的 `npx` 换成 `npx.cmd`。在资源管理器地址栏输入 `%USERPROFILE%\.pixel-crew` 即可查看办公室数据。

如果使用 npx 时提示安装 Pixel Crew，确认后继续。运行时保持终端开启，按 Ctrl+C 停止。下次执行同一命令即可回到原来的办公室。设置和工单保存在 `~/.pixel-crew/`。在 npx 或 node 命令末尾加 `--project .` 可读取当前目录的 package.json，加 `--port 4322` 可换端口。

1. 如果浏览器没有自动打开，请访问终端打印的地址，默认是 `http://127.0.0.1:4321`。右上角可以切换中英文。
2. 点击「生成快照」→「生成工作单」。只读取项目清单，不执行脚本。
3. 未指定其他项目时，对照 [v0.26.0 清单](https://github.com/BingGuanqi/pixel-crew/blob/v0.26.0/package.json)核实报告列出了 `pixel-crew · 0.26.0`、`start` 和 `test`，再点「批准完成」。

**从旧版升级**　先停止旧服务，备份[数据目录](docs/setup.md#find-your-data)。把新版 ZIP 解压到新目录，沿用原来的账号和数据目录参数。

**确认办公室版本**　点击顶栏齿轮，底部会显示正在运行的 Pixel Crew 版本。查看其他项目时，快照里的版本号属于该项目。也可以在 ZIP 解压目录执行 `node office/cli.mjs --version`，无需启动服务。[版本说明](https://github.com/BingGuanqi/pixel-crew/releases/tag/v0.26.0) · [核验发布附件和查看测试结果](CONTRIBUTING.md#verify-a-published-office)

**离线工具箱**　完整解压后用浏览器打开 `START-HERE.html`。工单实录、会话办公室、工具回放与 README 动画导出、交付对比和项目交接单都能离线使用。查询公开 Issue 或 Actions 时才会连接 GitHub。设置里的「离线指南」保留了启动和配置说明。

</details>

<details>
<summary>从源码运行（独立使用仓库内的 .data/ 目录）</summary>

```sh
git clone https://github.com/BingGuanqi/pixel-crew.git
cd pixel-crew
node cli.mjs --data .data --open
```

不需要自动打开浏览器时，去掉 `--open`。只用 Node 就能[自动验收一单并重启复查](CONTRIBUTING.md#自动验收一单)。完整浏览器测试需要 `npm ci` 和 Chromium。在 Pixel Crew 目录运行 `node cli.mjs --data .data --project "../my project"`，把引号里的路径换成自己的 Node 项目目录。

</details>

## 使用边界

默认只监听本机，未设置登录鉴权，请勿转发端口。数据以明文保存在本机。使用模型时，目标、岗位说明、选中的技能正文、协作材料和启用的工具回执可能发往相应服务并产生费用。开源版内置两种只读工具，不会替你运行导入的外部计划、任意技能脚本或修改代码。定时任务需要服务保持运行。

## 帮助改进下一版

[反馈使用问题](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report-zh.yml)只需选择卡住的步骤，写下预期和实际结果。想提建议，也可以[直接描述想做的事](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md)。反馈公开可见，请移除私人信息。

[入门任务](https://github.com/BingGuanqi/pixel-crew/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) · [自动验收一单](CONTRIBUTING.md#自动验收一单) · [核心测试](CONTRIBUTING.md#test-a-change-with-node-alone)

[项目封面](docs/social-preview.png) · [MIT 许可](LICENSE) · [Lucide 图标许可](LUCIDE-LICENSE.txt) · [中文贡献指南](CONTRIBUTING.md#中文贡献指南)
