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
