# Get unstuck in Pixel Crew

[中文排查指南](#中文排查指南) · [Setup](setup.md) · [Report a problem](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report.yml)

**Start with a local snapshot.** In New job, choose Project snapshot and Run. A report containing your project name means the browser, server and manifest reader work together. This check does not call a model.

| Symptom | Check first |
| --- | --- |
| The office won't open | Check `node --version` for Node.js 24+ or 22.x from 22.13.0. If a launcher finds a different version, switch to a terminal with a supported version and run `node office/cli.mjs --open` (desktop ZIP) or `node cli.mjs --open --data .data` (source ZIP). Leave the launch terminal running and paste its address directly into the browser. |
| Port is busy | If another office is already running, use its printed URL. Otherwise append `--port 4323` to your npx command. From an extracted ZIP, run `node office/cli.mjs --port 4323`. From source, run `node cli.mjs --data .data --port 4323`. Keep the original project and data options. |
| npx reports ENOTCACHED in offline mode | Even after a successful launch, npm may need the release URL again. While connected, download the ZIP for the same version from [Releases](https://github.com/BingGuanqi/pixel-crew/releases). Extract it, stop the old process, then run `node office/cli.mjs` from the extracted folder. Keep the same user and any original flags, including `--github` or `--data`. Use an absolute path for a custom data folder or project. |
| Data directory in use | Stop the previous instance before restarting. To run an independent office, use both a different port and a separate `--data` directory. |
| Jobs seem to be missing | The npx launcher uses `~/.pixel-crew/` while a source checkout uses `.data/`. Check the original launch command and [storage settings](setup.md#find-your-data). If you changed folders, use the original absolute paths. `--data` selects the office and its jobs. `--project` selects the package.json to read. Check that shell variables expand to non-empty paths before launching. |
| Wrong project or missing manifest | Launch with `--project .` from the folder containing package.json. Check that the file is valid JSON with string-valued scripts and dependency declarations. Choose **How to fix → Check again** after saving. If you changed folders, stop the old office and restart it in the correct one. |
| A task stays queued | Check the start time, the pause control and any running job. Pixel Crew takes one job at a time. Parallel steps run inside a job. |
| A provider is missing | Open employee Settings and look for a providers.json warning. #2 means the second entry. Check that models is an array such as `["model-id"]`. Refresh after saving. Restart from the updated terminal if you changed an environment variable. [Configuration example](setup.md#provider-options) |
| Test model says “Could not start” | In the terminal that launches Pixel Crew, try the command shown (`codex --version` or `claude --version`). Check installation and PATH, then restart the office. To keep the draft open, choose **Change model → Set up local chat** in v0.17.2 or later. Use [a trusted local service](setup.md#local-chat). Switching the form makes no request. Choose **Apply to job** for this order only. |
| A model job fails | Open the failed job and its timeline. For a missing CLI, check that `codex --version` or `claude --version` works in the launch terminal. In Team, open the affected agent’s Settings and use Test model. A test can incur charges. |
| A model test times out | Check the [retry details](setup.md#check-before-dispatch). An HTTP 5xx during a retry points to a service or gateway error. Try again later. For 429, check rate limits and quota. For 401 or 403, check sign-in and model permissions. A timeout alone does not identify the cause. |
| A model test works but a task fails | A test checks a short response. A job may need structured output or longer context. Try one agent with a short public task, no skills and tools off. [Check protocol and model settings](setup.md#provider-options). |

**Did my dispatch arrive?** From v0.18.0, if a response is lost the office checks the request ID against Jobs. It never resends automatically. Use **Open original** to inspect the matching job, even if another arrived later. Finding the order does not mean it succeeded.

**No match yet?** Select **Check again** to read the job list. If you still have the original form, retrying there reuses the request ID. Refreshing the same tab can recover an existing job, but cannot restore an unsent draft. With browser storage enabled, only the pending ID is saved in session storage. Closing the tab or choosing **Dismiss** ends the lookup without cancelling any job. Check Jobs before submitting again.

**Review by keyboard in [v0.9.0 or later](../README.md#quick-start).** In Jobs, use Tab to reach a job and Enter to open it. Close gets focus first. Tab to the timeline or receipts and press Space to expand them. Press Esc to return to the job list without approving anything. If another window approves the job while you have Approve selected, focus moves to Close.

**Before sending again**, check the selected people, tools and planned calls. Editing and rerunning creates a new job. It does not resume the failed step. Use Request changes on a pending delivery to send feedback to its team.

**Still stuck?** [Search issues](https://github.com/BingGuanqi/pixel-crew/issues) or [open a report](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report.yml). Tell us which step failed, what you expected and whether the local snapshot worked. GitHub issues are public. Avoid private prompts, logs, file paths, employee names, model URLs and keys.

## 中文排查指南

**先跑一次本机快照。** 在「派发任务」中选择项目快照，点「生成工作单」。报告能显示项目名称，就说明浏览器、本机服务和清单读取流程已连通。这一步不调用模型。

| 现象 | 优先检查 |
| --- | --- |
| 办公室打不开 | 用 `node --version` 核对 Node.js 24 及以上版本，或 22.13.0 起的 22.x 版本。若双击启动时显示其他版本，请在版本正确的终端里运行 `node office/cli.mjs --open`（桌面包）或 `node cli.mjs --open --data .data`（源码包）。保持启动终端运行，把终端地址直接粘贴到浏览器地址栏。 |
| 端口已占用 | 若已启动办公室，打开原终端打印的网址。否则在 npx 命令后加 `--port 4323`。ZIP 用户在解压目录运行 `node office/cli.mjs --port 4323`，源码用户在仓库运行 `node cli.mjs --data .data --port 4323`。保留原有项目和数据目录参数。 |
| npx 离线启动报 ENOTCACHED | 即使之前启动过，npm 仍可能需要访问下载网址。联网时从[发布页](https://github.com/BingGuanqi/pixel-crew/releases)下载相同版本的 ZIP 并完整解压。停止旧进程，在解压目录运行 `node office/cli.mjs`。使用同一系统账号，保留原来的启动选项，例如 `--github` 或 `--data`。自定义数据目录或项目时请用原目录的绝对路径。 |
| 数据目录已占用 | 先停止原服务。要同时开两间办公室，分别指定不同的端口和 `--data` 目录。 |
| 之前的工单不见了 | npx 默认使用 `~/.pixel-crew/`，源码启动默认使用仓库里的 `.data/`。若切换过目录，请用原来的绝对路径重开。`--data` 决定打开哪间办公室、读取哪些工单，`--project` 决定读取哪个项目的 package.json。用变量传路径时，请先确认变量有值。 |
| 项目不对或清单缺失 | 在 package.json 所在目录给 npx 命令加上 `--project .`。检查 JSON 格式、脚本和依赖声明是否为字符串，保存后点「查看原因 → 重新检查」。选错目录时，先停止服务，再从正确的目录启动。 |
| 任务一直排队 | 核对启动时间、暂停状态和正在运行的任务。工单逐张处理，组员在同一张工单内并行。 |
| 找不到模型通道 | 打开员工配置，查看 providers.json 提示。#2 指数组中第二条。models 要写成 `["model-id"]` 这样的数组。修正后点「重新采集」。若修改了环境变量，请在已更新变量的终端重启。[配置示例](setup.md#provider-options) |
| 实测提示「无法启动」 | 在启动办公室的终端运行界面显示的 `codex --version` 或 `claude --version`，检查安装和 PATH 后重启办公室。若要保留当前草稿，在 v0.17.2 及以上版本点「本单换模型 → 配置本机模型」，填写[可信的本机服务](setup.md#本机模型)。切换表单不会发请求，点「应用到本单」只影响这张工单。 |
| 模型任务失败 | 打开任务和执行时间线。命令找不到时在启动终端核对 `codex --version` 或 `claude --version`。进入「员工管理」中对应员工的配置，点击「实测此模型」。测试可能产生费用。 |
| 模型实测超时 | 查看[重试详情](setup.md#派单前核对)。重试时出现 HTTP 5xx 表示服务或网关报错，建议稍后再试。429 先查频率和额度，401 或 403 先查登录和模型权限。只有超时提示时，还不能判断原因。 |
| 模型实测通过，任务仍失败 | 短回复测试不能覆盖结构化输出和长上下文。先用单名员工、公开短任务、无技能和关闭工具的组合排查，再核对[协议和模型配置](setup.md#provider-options)。 |

**派单成功了吗？** 从 v0.18.0 开始，响应丢失时，办公室会按请求编号核对任务记录，不会自动重发。即使后来又有其他工单，点「查看原单」也只打开编号匹配的那一张。找到工单只代表服务已收单，执行结果以工单状态为准。

**暂未找到原单？** 点「重新核对」只会读取记录。原表单仍在时，重试沿用相同的请求编号。浏览器允许存储时，当前标签页的会话存储只保留待核对的编号，刷新可以找回已收单的任务，无法还原未提交的草稿。关闭标签页或点「关闭提示」会停止查找，不会取消工单。再次派发前请核对任务记录。

**[v0.9.0 及更新版本](../README.zh-CN.md#先跑一张真实工单)的键盘验收操作**。在工单列表按 Tab 选中工单，按 Enter 打开。焦点先停在「关闭」。按 Tab 移到时间线或回执，按空格展开。按 Esc 返回列表，工单保持原状态。若焦点停在「批准完成」时其他窗口已验收，焦点会移到「关闭」。

**重新派发前**，核对员工、工具和预计调用次数。「重新编辑」确认后会创建新工单，从头执行。若要带着修改意见交回原团队，请在待验收的工单上点「退回修改」。

**仍未解决时**，可以[搜索已有问题](https://github.com/BingGuanqi/pixel-crew/issues)或[填写反馈](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report-zh.yml)。请写清失败步骤、预期结果，以及本机快照是否成功。GitHub 反馈公开可见，请勿粘贴私人提示词、原始日志、路径、员工姓名、模型地址或密钥。
