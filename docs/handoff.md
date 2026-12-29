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

**Try it** from the [source checkout](../README.md#quick-start) on main. Open a delivered model job, choose **Request changes**, and send a specific correction. This starts another round with the original team and can incur charges. In the new job, expand **Compare deliveries** before approving. Open **Previous delivery** for the original receipts. The v0.7.2 release supports returning work. The inline comparison shown here was added on main after that release.

The comparison runs locally without model calls. It checks the full text of the two linked deliveries, even when only the first 8,000 characters of the previous answer went into the revision prompt. Large documents can be inspected separately. Changes in the output do not tell you whether a check passed.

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

## 验收返工单

在另一次测试中，质量主管和两名审查员读取了 [v0.7.2 的项目清单](https://github.com/BingGuanqi/pixel-crew/blob/v0.7.2/package.json#L5-L8)。首版交付为 `Scripts start, test`。点击「退回修改」，要求保留原文，在第二行说明工具回执能否证明这两个脚本运行过。

![返工单保留脚本名，新增一行说明回执无法证明脚本执行过。](revision-zh.png)

两轮均使用 Codex CLI，每轮调用模型 4 次，各产生 3 份来自同一次项目快照的只读回执。返工时重新采集了一次快照。两轮都没有执行脚本。组长复核已通过，仍待总经理验收。

**在自己的办公室里试用**。使用 [main 分支源码](../README.zh-CN.md#先跑一张真实工单)，打开一张待验收的模型工单，点「退回修改」并写明要求。确认后将重新调用原班员工，可能消耗额度或产生费用。打开新工单，展开「退回后改了什么」，核对新增和删除的行。点「追溯上次交付」可以检查原始回执。v0.7.2 已支持退回修改，图中的行级对比是此后加入 main 的功能。

对比在本机完成，不调用模型。上一版超过 8,000 个字符时，模型的返工提示只包含开头部分。页面仍基于两份完整交付比较，内容过长时提示分别查看。正文发生变化不代表验收条件已经满足。
