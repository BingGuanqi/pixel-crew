# Inside one QA job

[中文](#一张质量保障部工单) · [Watch the replay](../README.md) · [Configure a model](setup.md)

One person asked for a two-line onboarding tip. The QA lead assigned the startup script check to Review A and the approval instructions to Review B. This is the job in the 15-second replay, recorded locally against Pixel Crew’s own v0.3.0 manifest.

## What actually ran

| Codex CLI call | Start | End | Assignment |
| --- | ---: | ---: | --- |
| Lead | 0.002 s | 14.141 s | Divide the request |
| Review A | 14.144 s | 47.825 s | Find the startup script name |
| Review B | 14.147 s | 47.824 s | Check the supplied approval steps |
| Lead | 47.826 s | 62.565 s | Review both answers and combine them |

Times are relative to the start of this job. The two reviewer calls overlapped for 33.677 seconds. At **62.567 seconds** the job was ready for a person to review. Runtime depends on the task and provider.

The three read-only tool receipts came from **one shared snapshot**. It listed the script names `start` and `test`, runtime dependency `lucide-static`, and development dependencies `playwright` and `prettier`. The tool did not run either script. The approval sequence came from the request.

## Offline player

[Download the player](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html) and open the HTML file in a browser. Try **Two or more active → ›** to catch the last millisecond of B1. The three rows divide the whole delivery into time with zero, one or multiple active calls. A gap only means no model call was recorded then.

**Pick a desk.** Select Review B to jump to 14.147 s. The two lit monitors show simultaneous model calls. The yellow label marks the call you're inspecting. Select the lead twice to compare the two assignments. The notes summarize this recording. They are not a screen capture or a verdict on the work.

**Who overlapped?** Select a pair to jump to the first instant their calls overlapped. Each row totals all their intervals together. With three agents active for one second, three pairs each show one second, but the team spent just one second in parallel. A call lasting zero milliseconds is still selectable and never lights up a monitor.

To inspect another run, open a delivered job in Pixel Crew and choose **Call timeline → Preview anonymous Markdown for GitHub → Download .md**. In the player, open that file or paste the complete Markdown source. Use a single unedited report, up to 64 KiB and 256 calls. A rendered table or an entire README won't work. If the report doesn't match, the previous replay stays open.

The player checks that the numbers agree with the table and chart. It cannot confirm who generated a report or whether the job succeeded. Imported jobs show timing only. Switch languages to export Markdown, animated SVG or a still PNG with the same relative times. Check the file before you share it.

### Compare two deliveries

In [Replay 1.3](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html), select **Compare two jobs**. Both recordings are real local QA jobs about a two-line onboarding tip. Each has four model calls. Job 02 took **37.337 seconds less** to deliver than job 01. This describes two different runs. Timing alone cannot establish why they differ or which reply was better.

Select **01** to inspect the README job, **02** for the second recording below. Choose **Two or more active** to jump to the first overlap. The shorter job had only **6.548 s** of parallel calls. You can review the numbers without downloading anything.

<details>
<summary>4 model calls · 25.230 s to delivery · 6.548 s in parallel</summary>

```text
A  +########+......+######+
B  .........+#####+........
C  .........+######+.......
```

Each row is one agent. `#` full interval · `+` partial · `.` no call. Times below are seconds from job start.

| Call | Start | End | Duration |
| --- | ---: | ---: | ---: |
| A1 | 0.002 | 10.145 | 10.143 |
| B1 | 10.148 | 16.698 | 6.550 |
| C1 | 10.150 | 17.830 | 7.680 |
| A2 | 17.831 | 25.228 | 7.397 |

Parallel time counts each instant with two or more active calls once. Delivery excludes queueing and human review.

</details>

![Two deliveries with the first overlap in job 02 selected](replay-set-en.png)

**Compare your own work.** Choose **Open 1–24 .md files** and select multiple reports together. Each file must be one complete anonymous report. The player uses the order returned by the file picker. It opens the last job with the first as the baseline. If one file fails, the entire selection is rejected and the old view stays open.

Choose a numbered bar and **Set as base**. Select another bar to see its delivery and overlap times minus that baseline. Green counts the time with two or more active calls, once per instant. A letter can represent a different employee in another job.

**Save all** downloads one offline HTML with all the relative timings, the selected job and the baseline. **Single HTML** saves just the current job. Each includes the player and its two public recordings. Filenames, prompts, original Markdown and paste drafts stay out. Timings can still be recognizable. Check the file before sharing and only open HTML from trusted sources.

### Make a desk animation

1. Open the [offline player](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html) in a browser. Try the bundled job or load one anonymous Markdown report. If an import fails, the previous job stays loaded. Check its source, call count and duration.
2. Select **README ↓**. A through E match the report. The number after × counts calls. A desk lights up only during a model call. The still shows the first instant with the most active agents. A zero-duration call counts but never lights a desk.
3. Download the ZIP and inspect it locally. Place `pixel-crew.svg` and `pixel-crew-still.svg` beside your README. Paste the contents of `embed.md` into the README. If those filenames are taken, use a subfolder and update both paths. The project link is optional.

![Export panel with three anonymous desks at peak activity](desk-kit-en.png)

The animation plays the job in 15 seconds and holds for two seconds. Very short calls may fall between frames. Step through them in the player. GitHub selects the separate still for readers who prefer reduced motion. The files omit prompts, model names, original filenames and absolute times. Team size, activity patterns and durations can still be distinctive. Review the files before sharing. The tool never uploads them or edits a repository.

## Replay a handoff

In [v0.10.0 or later](../README.md#quick-start), open **Jobs → a delivered model job → Call timeline**. For the job above, **Parallel time** jumps to 14.147 s, the first instant both reviewers were active. **Longest call** jumps three milliseconds earlier, when Review A started. Select the lead twice from the start to see the two separate calls that add up to 28.878 s.

**Inspect one millisecond.** In [v0.11.0 or later](../README.md#quick-start), the two buttons under the slider pause playback and step between starts and ends. Hover over a bar to see its start, end and duration without moving the playhead. Select the bar to jump to its start. Each letter beside a name matches the same agent in the anonymous export. Select **Parallel time**, then **›**. At 47.824 s, C1 has ended and B1 has one millisecond left. Step again to see the gap before the lead resumes. The 1 ms label describes the interval, while B1's full call took 33.681 s.

![Local replay at the start of simultaneous review](replay-en.png)

The slider follows the original timestamps. A full playback takes 6–15 seconds. Use arrow keys to move one millisecond, or Home and End to jump to the start and delivery. Playback never runs tools or contacts a model.

The local panel shows names. Use the anonymous export preview before sharing. To add the animation to your GitHub README, download the SVG, save it beside the README and include the following Markdown. The [export from this job](replay-en.svg) stays still with reduced motion enabled.

```md
![Model calls for one reviewed job](pixel-crew-replay.svg)
```

## What the manager saw

> The startup script is `start`.
>
> Click Create snapshot → Run → Approve.

The lead passed the result. The recording ends before human approval. To inspect a similar job, open **Jobs → Tool receipts** and **Model calls**. If the evidence falls short, choose **Request changes** and specify the missing check. A revision can incur additional model costs.

**Try it on your project** with [the launcher](../README.md#quick-start) and `--project .` from a Node project. Connect a model for your QA team, choose **New job → Onboarding tip**, and check the selected skills and receipts before confirming. Run only on a project you are comfortable sharing with that provider.

## Compare a revision

In a separate test, the QA lead and two reviewers read [the v0.7.2 manifest](https://github.com/BingGuanqi/pixel-crew/blob/v0.7.2/package.json#L5-L8). The first delivery was `Scripts start, test`. We chose **Request changes** and entered this instruction.

> Keep the first line exactly as delivered. Add a second line explaining whether these scripts were run. Use only the tool receipts.

![The original script list is unchanged. The new line says the receipts do not establish execution.](revision-en.png)

Both rounds used Codex CLI. Each round made four model calls and produced three read-only receipts from one project snapshot. The second round ran the tools again. The new line describes a limit of that evidence. Neither round ran the scripts. The lead passed the revision and left it for human review.

**Try it** in [Pixel Crew v0.8.0 or newer](../README.md#quick-start). Open a delivered model job, choose **Request changes**, and send a specific correction. This starts another round with the original team and can incur charges. In the new job, expand **Compare deliveries** before approving. In v0.14.0, select **V1** in **Revision history** for the original receipts.

The comparison runs locally without model calls. It checks the full text of the two linked deliveries, even when only the first 8,000 characters of the previous answer went into the revision prompt. Large documents can be inspected separately. Changes in the output do not tell you whether a check passed.

## Review three versions

An employee used Codex CLI to draft a two-line onboarding note from the names `start` and `test`. We asked for an explicit statement that no scripts had run. V2 included it. When we asked for one line per script, V3 listed useful checks but dropped that statement. Each version used one model call. We left V3 awaiting review.

1. Open **Revision history → Change requests** on any of the three jobs. Select **V3** to see the latest response. Reloading this local URL reopens V3 in the same office.
2. Open **Compare deliveries** to see what disappeared between V2 and V3. Choose **Compare with first** to check the overall change, then **Compare with previous** to return.
3. Check the full result against both requests. A version can be pending or failed. Only a delivered job awaiting your decision has an **Approve** button.

**Checking an approval after a restart.** Pixel Crew v0.15.0 shows the manager’s return times and final approval time under **Change requests**. On v0.14.0, open each version’s event log and the approved job to check those times separately. The office records a role and time. Approval has no separate comment or personal signature.

Browsing and comparing stored text in v0.14.0 costs no model calls. **Request changes** starts another paid or quota-consuming round when you confirm. [See the two requests in Chinese](history-zh.png).

## 一张质量保障部工单

[返回中文首页](../README.zh-CN.md) · [查看回放](tour-zh.gif)

首页的 15 秒回放取自一次真实派单。目标是写两行新手提示，使用的是 Pixel Crew 自己的 v0.3.0 项目清单。

| Codex CLI 调用 | 开始 | 结束 | 分工 |
| --- | ---: | ---: | --- |
| 质量主管 | 0.002 秒 | 14.141 秒 | 拆分目标 |
| 代码审查 A | 14.144 秒 | 47.825 秒 | 从清单中核对启动脚本名 |
| 代码审查 B | 14.147 秒 | 47.824 秒 | 整理派单人提供的验收步骤 |
| 质量主管 | 47.826 秒 | 62.565 秒 | 复核两份结果并汇总 |

两名员工的模型调用重叠了 33.677 秒。工单在第 **62.567 秒** 进入待验收。三份只读回执来自同一份快照，列出了脚本名和依赖名。工具没有执行脚本，验收步骤来自派单人提供的说明。

交付物说明启动脚本名是 `start`，操作顺序为「生成快照 → 生成工作单 → 批准完成」。录制结束时组长复核已通过，仍待总经理验收。打开「任务记录」可核对工具和模型回执。证据不足时可点「退回修改」，写明需要补充的检查。返工可能产生额外模型费用。

想用自己的项目复现，可以在 Node 项目目录中给[启动命令](../README.zh-CN.md#先跑一张真实工单)加上 `--project .`。配置质量保障部的模型，点击「派发任务 → 新手指引」。确认前请检查技能与工具范围，确保允许把清单信息发送到所选通道。

## 离线回放器

[下载回放器](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html)，直接用浏览器打开 HTML 文件。点「多人并行」，再点「›」，就能看到 B1 最后 1 毫秒。三行统计按同时调用模型的人数划分整段交付时间。没有调用记录的时段也可能在执行其他工作。

**点开工位。** 点「代码审查 B」跳到第 14.147 秒。两台显示器同时点亮，表示两个模型调用发生了重叠。黄色名牌标出当前查看的调用。点两次主管，比较拆单和汇总。下方文字概括这次实录的工作内容，不能据此判断任务是否通过验收。

**谁在同时调用模型？** 点一组跳到首次重叠，行尾是两人所有重叠区间的总时长。三人同时调用模型一秒，会有三组各显示一秒，团队并行时间只增加一秒。零毫秒的调用可以点开查看，显示器保持熄灭。

要看自己的工单，在 Pixel Crew 的已交付工单里依次点「协作时间图 → 预览匿名 Markdown → 下载 .md」。在回放器选择该文件，或粘贴完整 Markdown 源码。每次导入一张原样导出的回执，上限 64 KiB、256 次调用。请勿粘贴渲染后的表格或整份 README。导入失败会保留原回放。

回放器核对时间表、合计和图表是否一致，无法确认回执来源和工单质量。导入的工单只显示时间数据。切换语言后可以重新导出 Markdown、SVG 动画或 PNG 静态图，分享前请检查文件。

### 对比两次交付

在[离线回放器 1.3](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html)点「对比两次交付」。两次真实任务都请质量组写两行新手指引，各调用模型 4 次。工单 01 是首页实录。工单 02 在 25.230 秒交付，比第一张少用 37.337 秒。两人同时工作的时间只有 6.548 秒。点「多人并行」跳到两人首次同时调用模型的时刻。仅凭耗时不能判断原因或回答质量。[查看第二份原始时间表](#compare-two-deliveries)

![第二张工单首次并行，两名审查员的屏幕同时亮起](replay-set-zh.png)

**对比自己的工单**　点「打开 1–24 份 .md」，一次多选几份匿名回执，每个文件放一份完整报告。编号按文件选择器返回的顺序排列。默认以第一张为基准，打开最后一张。任一文件有误，本次整组都不导入，原回放保留。

点一个编号，选择「设为基准」，再点另一张。括号里显示当前工单减去基准工单的时间差。绿色是至少两人同时调用模型的时长，多人同时工作的一段时间只计一次。不同工单中的相同字母不一定代表同一名员工。

**导出全部**会把每张工单的相对时间数据、当前选择和基准放入一个离线 HTML。选「单张 HTML」只导出当前工单。两者都带回放器和内置的两份公开实录，不带文件名、提示词、Markdown 原文或粘贴草稿。时间特征仍可能具有辨识度，分享前请核对。只打开来源可信的 HTML。

### 制作工位动画

1. 用浏览器打开[离线回放器](https://github.com/BingGuanqi/pixel-crew/releases/download/replay-v1.3.0/pixel-crew-replay.html)。先用首页实录试一次，或载入自己的匿名 Markdown。导入失败会保留上一张工单，请先核对来源、次数和用时。
2. 点 **README ↓**。A 到 E 与回执中的员工代号一一对应，× 后面是调用次数。工位只在模型调用期间亮起。静态图截取并行人数首次最多的时刻。零时长调用计入次数，工位不会因此亮起。
3. 下载 ZIP，在本地检查内容。把 `pixel-crew.svg` 和 `pixel-crew-still.svg` 放在 README 旁边，将 `embed.md` 的内容粘贴进 README。目标目录若已有同名文件，可换子目录并修改两处路径。项目链接可自行删去。

![匿名三人工单的工位动画导出面板](desk-kit-zh.png)

动画用 15 秒回放整张工单，最后停留 2 秒。非常短的调用可能一帧都看不到，可在播放器里按步查看。开启「减少动态效果」时，GitHub 会选择单独的静态图。导出不包含工单正文、模型名、原始文件名或绝对时间，但团队人数、任务节奏和耗时仍可能有辨识度。请核对后再决定是否分享。工具不会上传文件或修改仓库。

## 回放一次交接

在 [v0.10.0 或更新版本](../README.zh-CN.md#先跑一张真实工单)打开「任务记录」，选择一张已交付的模型工单，展开「协作时间图」。以首页的工单为例，点「并行时间」跳到两名审查员同时工作的第 14.147 秒。点「最长单次调用」回到前 3 毫秒，正好是代码审查 A 开始的时间。从起点点两次主管，可以逐次查看合计 28.878 秒的两次调用。

**查看只差 1 毫秒的交接。** 从 [v0.11.0](../README.zh-CN.md#先跑一张真实工单) 起，进度条下方的两个按钮可以暂停播放，逐个查看调用开始和结束的时刻。悬停在色条上可查看起止时间和耗时，进度条保持原位。点色条可以定位到这次调用的起点。姓名旁的字母与匿名导出代号一致。点「并行时间」，再点一次「›」，就能看到第 47.824 秒时，C1 已结束，B1 还剩 1 毫秒。再点一次，可以看到主管接手前的空隙。上方的 1 毫秒是当前时段的长度，B1 整次调用用了 33.681 秒。

![本机回放停在两人开始同时审查的一刻](replay-zh.png)

进度条按照原始记录标注时间。完整回放用时 6 至 15 秒。方向键每次移动 1 毫秒，Home 和 End 键可以跳到起点和交付时刻。回放不运行工具，也不请求模型。

本地面板会显示姓名，分享时请先检查匿名预览。要在 GitHub README 中展示动图，下载 SVG，放到 README 同一目录，加入以下 Markdown。[本单的导出图](replay-zh.svg)在开启「减少动态效果」时保持静止。

```md
![一张已复核工单的模型调用](pixel-crew-replay.svg)
```

## 验收返工单

在另一次测试中，质量主管和两名审查员读取了 [v0.7.2 的项目清单](https://github.com/BingGuanqi/pixel-crew/blob/v0.7.2/package.json#L5-L8)。首版交付为 `Scripts start, test`。点击「退回修改」，要求保留原文，在第二行说明工具回执能否证明这两个脚本运行过。

![返工单保留脚本名，新增一行说明回执无法证明脚本执行过。](revision-zh.png)

两轮均使用 Codex CLI，每轮调用模型 4 次，各产生 3 份来自同一次项目快照的只读回执。返工时重新采集了一次快照。两轮都没有执行脚本。组长复核已通过，仍待总经理验收。

**在自己的办公室里试用**。使用 [Pixel Crew v0.8.0 或更新版本](../README.zh-CN.md#先跑一张真实工单)，打开一张待验收的模型工单，点「退回修改」并写明要求。确认后将重新调用原班员工，可能消耗额度或产生费用。打开新工单，展开「退回后改了什么」，核对新增和删除的行。在 v0.14.0 的「交付记录」里点 V1 可检查原始回执。

对比在本机完成，不调用模型。上一版超过 8,000 个字符时，模型的返工提示只包含开头部分。页面仍基于两份完整交付比较，内容过长时提示分别查看。正文发生变化不代表验收条件已经满足。

## 三版交付如何验收

让一位员工根据 `start` 和 `test` 两个脚本名写两行交接说明。第一次退回要求写明「未执行任何脚本」，V2 做到了。第二次要求按启动和测试各写一行。V3 列出了要核对的条件，却漏掉了上一轮的声明。三版各调用一次 Codex CLI，第三版仍待验收。

![真实工单的两次修改要求，V1、V2 已退回，V3 待验收。](history-zh.png)

1. 在任一版工单展开「交付记录 → 历次修改要求」，直接点 V3。刷新当前地址仍会在同一办公室打开 V3。
2. 展开「退回后改了什么」，看 V2 到 V3 删了哪些话。点「与初版对比」看整体变化，再点「与上一版对比」切回。
3. 对照两次要求核对全文。新版本也可能还在排队或执行失败，只有待验收的工单可以批准。

**重启后核对审批记录**　在 v0.15.0 展开「历次修改要求」，可以一起查看总经理每次退回的时间和最终验收时间。v0.14.0 可分别查看各版执行时间线与已批准工单。办公室记录操作角色和时间，批准时没有单独的评语或个人签名。

v0.14.0 在本地读取历史和对比正文，不调用模型。再次确认退回修改会启动新一轮工作，可能消耗额度或产生费用。
