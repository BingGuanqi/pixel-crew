# Models, Skills and scheduled work

[中文接入指南](#第一张模型工单) · [Quick start](../README.md#quick-start)

## Find your data

Both npx and the desktop ZIP store jobs, settings and optional inputs in `~/.pixel-crew/`. For either one, replace every `.data/` below with `~/.pixel-crew/`. The source launchers select `.data/` inside the repository. To use a different directory, run the CLI with `--data DIR`. An explicit `--data` takes precedence over `CREW_DATA`. Stop the current server and back up that directory before changing versions.

Use `--open` to open the local URL after the server starts. Set `PIXEL_CREW_NO_OPEN=1` to suppress this in the launch scripts. Append `--project .` to the npx command to read your current Node project. Without it, the first snapshot reads Pixel Crew’s own manifest. Use `--data DIR` for a separate office or `--port 4322` to change the listening port. Run with `--help` to see the options.

## Snapshot comparisons

The reference is the most recently approved successful project snapshot with comparable data at collection time. Pending jobs, failed reads and snapshots from before v0.5.0 cannot become the reference. Approving an older comparable job later makes it the new reference. Existing reports retain their original comparison.

Projects are matched by resolved directory and package name. Moving or renaming a project starts a new history. The launcher's own bundled manifest uses a stable identity across npm caches. The local job store includes project and package metadata, entry names and SHA-256 fingerprints of script commands and dependency declarations. Keep it private. Raw commands and dependency values are omitted from snapshots. Only `scripts`, `dependencies` and `devDependencies` are compared. This does not inspect lockfiles, installed versions or source changes.

## Check a pending snapshot

A project can change while you review it. Since v0.15.0, choosing **Approve** rereads the project manifest and checks whether another snapshot has become the baseline. If anything needs attention, the original job stays pending. Its report and the comparison it was delivered with stay intact.

![The current file adds dev and a development dependency, changes test, and removes start.](approval-en.png)

**Try it in a disposable project.** Start the office with `--project` pointing at a copy of a Node project. Create a snapshot. Before approving it, rename the `start` key to `dev` in the copy. Choose **Approve** and check for the addition and removal.

- **Create new snapshot** makes a separate job. Review and approve that job, then open a new handoff draft. It should list `dev`. The previous job remains pending.
- **Approve saved copy** deliberately makes the original snapshot the baseline for its own project. The office checks again before saving. A second edit to the same script can require a new decision. Old decisions remain visible when you reopen the job.
- If the file cannot be read or belongs to another project, check the folder, package name and JSON and choose **Retry approval**. The office never compares declarations across projects.

The check runs locally without a model. It reads package identity, the package version and the three sections above. Snapshots created before v0.15.0 lack the extra version fingerprint, so a version-only edit cannot trigger their warning. The check describes the file at read time. It does not lock the file, execute commands, inspect installed dependencies or update an already open draft.

## Delegate from a snapshot

**Two ways to start.** After you approve a project snapshot, open **Jobs → All** with the search cleared. Until your first model job, you can preview either available draft. Later, use **New job** to find them again.

- **Edit draft** starts with approved script names and one agent. Tools and skills stay off. Expect one model call.
- **Preview team** opens the **Onboarding tip** template. The QA lead divides the work, two reviewers work in parallel and the lead checks their replies. Expect four calls, plus three if the lead requests a revision. Enabled tools read the current manifest at execution time, so it may differ from the approved copy. This option needs a readable manifest and a QA lead and two teammates whose only tool is the project reader.
- **Models & inputs** beside **Dispatch** opens each route and shows which employees receive which receipts. No request goes to a model just by opening this preview. Adding a teammate outside the template clears the tool checkbox. Check the new roster before enabling it again. Providers can retry, so estimates are not spending limits.

### One-agent handoff

After you approve the bundled snapshot, choose **Jobs → Edit draft**. Later, use **New job → Draft a project handoff**. The draft asks one employee to write two lines for a new contributor.

1. Check the script names and remove anything private. The list comes from the most recently approved snapshot of this project. Changes to the file or later approvals do not rewrite an open draft.
2. Choose an employee and, if needed, **Change model** for this job. **Test model** sends a separate random challenge. Neither opening the draft nor testing dispatches work.
3. **Dispatch** plans one model call. The provider receives your edited goal and the employee’s name, role and instructions. This draft uses no skills or tool receipts. Testing and dispatch can both incur charges.
4. Review the reply. For the bundled project, expect `start` and `test` as possible entry points. Ask for changes if the reply claims the tests passed. The snapshot proves only that the scripts were declared.

The shortcut needs an employee without selected skills and at least one eligible script name. It includes up to eight names, prioritizing `start`, `dev`, `test` and `build`. It omits long names and names with spaces or unusual characters. A partial list shows the count. You can always [write your own job](#start-with-a-single-agent).

[See the actual Codex CLI delivery in Chinese](brief-result.png) · The separate check passed. The job made one recorded call, returned two lines and was left for human review.

## Start with a single agent

Open **Team**, choose an employee, then **Settings**. Choose a provider and a model. **Test model** sends a random challenge without your job or skills. A successful check means that model returned the expected code on that request. A CLI default can change, so repeat the check after changing profiles. Save with **Save**.

Choose **New job → Assign to agents → Solo · one agent**. Select the person you just configured. Leave tools off and clear any private skills. Here is a public task with a checkable answer.

> Write two lines for the release manager. Windows and Ubuntu passed. The macOS job was cancelled without reporting any steps. First summarize what is known. Then say what you would check next. Do not speculate about the cause.

Check the recipient and call estimate, then click **Dispatch**. Look for both passes and the cancellation. If the answer claims all tests passed or blames a particular cause without evidence, choose **Request changes**. Otherwise, check the proposed next step and **Approve**. A reasonable next step is to read the run annotations. [What happened in the original run](actions.md)

One solo dispatch uses one model call. A department of two reviewers plus one lead typically makes four calls and up to three extra calls for an automatic revision. Tests, retries and manual returns can add costs.

### Check before dispatch

**Missing CLI?** In v0.21.0, the office checks for the Codex and Claude executables when loading the provider list. A missing command appears next to **Dispatch**. Select that warning, then **Change model**. Choose a configured provider or **Set up local chat** if you already run a compatible service. **Apply to job** keeps the draft and leaves staff defaults alone.

The file check runs no commands and sends no model requests. It cannot confirm sign-in or model access. If you install a CLI or change PATH, restart Pixel Crew in that terminal and choose **Test model**. Older checks show past results. The warning does not block dispatch.

In [v0.8.0 or newer](../README.md#quick-start), open **Inputs** on a model card. You can see each employee’s skills and whose tool receipts they may receive. For example, a department lead can review both workers’ receipts. The workers each see their own receipts and the lead’s. The preview lists sources, not the future results. Tools read fresh data when a job runs.

Use **Test model** without leaving your draft. Each test sends a random code through one provider and model combination, with no goal, staff instructions, skills or receipts. An exact match records the time of the check. Testing can incur a separate charge. You can still change employees or cancel. In v0.7.2, test from the employee editor before opening a draft.

**Change the model for one job** · [v0.10.0 or later](../README.md#quick-start)

1. On a model card, choose **Change model**. Pick one person or everyone on that card. Select the provider and model, then test if needed.
2. Choose **Apply to job**. The draft keeps your goal, start time and tools. Check the names marked **This job only** and open **Inputs** before dispatch. To undo, open **Change model** again and choose **Use staff defaults**.
3. Dispatch when ready. Revisions keep that model. New jobs and automatic follow-ups keep the original staff settings. There is no automatic fallback if a provider fails.

![Codex CLI passing a check in the job model picker](job-model.png)

In a clean office, we switched the assistant from Claude Code to Codex CLI for one job. The initial delivery and the revision each recorded one Codex call and one project receipt. The revision clarified that the manifest did not prove either script ran. The employee profile still pointed to Claude Code.

**What happened while you waited?** Claude Code tests show when the CLI starts and how many retries it reports. In this check the CLI reported two retries, the last with HTTP 500. The 75-second limit ended the check. We kept the draft and sent no job. A later retry can still succeed if the correct code arrives in time. The count tracks retry notices, not billable requests.

![Claude Code test timed out after two retries, last status HTTP 500](retry-en.png)

| Before dispatch | Ready for review |
| --- | --- |
| [![QA lead with one planned model call, no skills and no receipts](dispatch.png)](dispatch.png) | [![QA lead distinguishes two passes from the unverified macOS result](solo-delivery.png)](solo-delivery.png) |

We ran the prompt above through Codex CLI. The check took one request. The job took one more, with no tool receipts. The agent proposed checking cancellation history and rerunning the workflow. No rerun took place. The job remains open for human approval.

## Local chat

Use [v0.9.0 or later](../README.md#quick-start) for this editor option. On older versions use [providers.json](#provider-options) below.

1. Start a trusted, keyless Chat Completions service on this computer. In the employee editor, choose **Local chat**. If the base URL is `http://127.0.0.1:11434/v1`, enter **11434**.
2. Click **List models** to request `GET /v1/models` on that port. Choose a model or type its ID directly if the service has no list. Only the first 200 distinct valid IDs appear.
3. Click **Test model**. A pass requires a matching random code from `POST /v1/chat/completions`. Save the employee and [dispatch a single-agent job](#start-with-a-single-agent).

The port and model are saved with the employee. Switching providers leaves the service and your configuration file untouched. Test again if a different service starts on the same port. A local gateway can still forward prompts upstream. Check the [data flow](#data-flow) before sending work.

## Provider options

- Codex CLI or Claude Code must be installed and authenticated separately. The app launches them in temporary working folders and requests structured output. Codex runs with read-only sandbox settings. Claude Code is invoked with tools disabled.
- For HTTP models, put the following in `.data/providers.json` and use the refresh button in the office. The example assumes your own local server exposes a compatible chat endpoint. Replace the model ID.

```json
{
  "providers": [
    {
      "name": "Local",
      "baseUrl": "http://127.0.0.1:11434/v1",
      "wire": "chat",
      "models": ["your-model-id"]
    }
  ]
}
```

Give each entry a non-empty name, a baseUrl without credentials, query or fragment, and a supported wire. The optional models list takes non-empty strings under 160 characters. If one entry is invalid, the other providers stay available. Malformed JSON disables the whole file until you fix it. Employee settings show the reason and entry number. An absent file is normal.

The base URL excludes the final method path. The supported wire formats are `chat` (chat/completions), `responses` (responses) and `messages` (messages). For a remote provider use HTTPS and include `"keyEnv": "CREW_PROVIDER_KEY"`. Set that environment variable in the server process. Only loopback endpoints may omit it. Never put keys into a tracked file. A provider that cannot return the requested JSON may fail a task.

## Data flow

Model-free snapshots read package.json in this repository or the directory specified by CREW_PROJECT. The project tool returns the package name, version, script names and dependency names. The plans tool can include the whole imported plan summary. Standard model tasks have tools off by default. Reviewing an imported source requires tools. Employee instructions, selected skill text, prompts, relevant upstream outputs, enabled receipts and revision feedback go to the chosen model. Inspect the inputs before dispatch. Do not use untrusted providers or skills.

To add a Skill, create `.data/skills/my-skill/SKILL.md`, refresh, then select it in employee settings. Skills provide text instructions. They do not grant command execution. Avoid including secrets. The data directory defaults to `.data/` and can be replaced with CREW_DATA. Keep it outside version control. Each directory supports a single running server. PORT overrides 4321.

## Local queue

From v0.11.1, open **Plans** to see upcoming local jobs by date. Once a job is due, it leaves the calendar grid. Select the card above the grid to see the ready queue. **Jobs** shows each position in the full queue, even when you search. Waiting time starts when the job is both submitted and due.

Pixel Crew starts one local job at a time. Among due jobs, nudged jobs go first, then earlier start times, then submission order for ties. A nudge cannot start a future job early or interrupt an active job. The employee desk shows that employee’s next eligible job.

**Try without a model.** In a fresh office, select **Jobs → Pause queue**. Create a project snapshot with the start time blank. Check **On hold**, then select **Resume queue**. The snapshot runs and waits for your approval. Pausing persists across restarts. Active jobs and external schedulers continue during a pause.

## Optional automation feed

Open **Plans → Check a file** in the local office. Choose an export from your scheduler. The browser checks the format without uploading the file, changing the office or calling a model. If the second item repeats the first ID, the checker points to both positions. Fix it and select the file again.

For a script, run `node cli.mjs --check-plans ./export.json` from the source tree. It prints counts and exits with 0 on success or reports the first problem and exits with 1. No server starts. A valid file can still contain incorrect times or results.

Each item needs a unique, stable string `id` and a non-blank `title`. Use Unix **milliseconds** for the last result (`time`) and next scheduled run (`next`). A zero indicates no known timestamp. Omit an optional field to use the default. Use a UTF-8 JSON array of up to 1,000,000 UTF-16 units.

```json
[
  {"id":"build","title":"Build","enabled":true,"time":0,"next":0,"status":"pending","summary":"Local build","inProgress":false}
]
```

Once the check passes, have the scheduler replace **plans.json** in the office data folder. Write a temporary file in that folder, close it and rename it into place.

| Launch | Feed file |
| --- | --- |
| Desktop or npx | `~/.pixel-crew/plans.json` (Windows `%USERPROFILE%\.pixel-crew\plans.json`) |
| From source with npm start | `.data/plans.json` |
| Custom data folder | `plans.json` inside `--data` or `CREW_DATA` |
| GitHub office | Uses Actions instead |

Select **Refresh** or wait for the next read. An empty array means the scheduler sent zero plans. If validation fails, the calendar skips the entire file until the scheduler replaces it. A correction with the same ID and result time updates the employee receipt without triggering a second review. Keep the ID tied to one plan so you do not reuse another plan’s owner or review rule.

**Yesterday** keeps external runs scheduled just before midnight on their original date. If the recorded time is more than 15 minutes past, the entry moves to **Overdue**. This only describes the schedule in the file. Check the external scheduler for the actual result.

The server reads the file every minute. Write the full file atomically. Invalid rows invalidate the batch. A missing file means no feed is connected. The calendar shows one next run per enabled plan. To trigger a model review when a later result arrives, explicitly enable **Auto-review new runs…** for that plan. Update time only for a new result. Disabled or in-progress entries do not trigger model reviews. The original scheduler remains responsible for execution.

## Local state

Use a dedicated, trusted desktop account. The local API has no authentication. Do not proxy or expose it. Stopping the server stops polling. On restart, overdue queued work may run and interrupted jobs are marked failed. Back up the data directory before upgrading. For a fresh start, use an empty CREW_DATA directory.

## 验收前核对当前项目

交付到验收之间，项目可能又有改动。从 v0.15.0 起，点「批准完成」会重读可比较快照对应的项目清单，也会检查验收基准有没有改变。遇到变化，原工单仍待验收，交付报告与当时的对比保留原样。

![当前文件新增 dev 和一项开发依赖，修改 test，移除 start。](approval-zh.png)

**用副本试一次。** 启动时用 `--project` 指定一份 Node 项目副本。生成快照，先别批准。把副本中 `package.json` 的脚本名 `start` 改成 `dev`，再点「批准完成」，即可看到新增和移除的两项。

- 「生成最新快照」会另建工单。核对并验收新单后，新开的交接草稿会列出 `dev`。原单仍待验收。
- 「仍验收原快照」会把原件设为原项目的对比和派单基准。保存前再次核对，同一脚本又有改动时需要重新确认。重开已验收工单可看到选择原件的记录。
- 文件无法读取或项目不匹配时，核对目录、包名和 JSON 格式，再点「重新尝试验收」。不同项目之间不比较声明。

核对只在本机进行，不调用模型。检查项目身份、版本号和 `scripts`、`dependencies`、`devDependencies` 三组声明。v0.15.0 以前的快照没有版本号指纹，仅改版本号不会触发旧单提示。核对反映读取时的状态，不锁定文件、不运行脚本、不检查安装结果，也不会改写已打开的草稿。

## 从快照派一张单

**两种起步方式。** 验收项目快照后，在「任务记录 → 全部」清空搜索。首次使用模型派单前，这里显示可用的草稿入口。之后仍可从「派发任务」找到对应模板。

- 「编辑草稿」把验收过的脚本名交给一名员工，不带工具和技能，预计调用一次模型。
- 「预览分工」打开「新手指引」模板。质量主管拆单，两位组员并行处理，主管汇总复核。预计调用四次，自动返工另加三次。启用工具后，执行时会重新读取项目清单，内容可能与已验收快照不同。项目清单需可读，质量主管和两位默认组员都应只配置项目清单工具。
- 点「确认派发」旁的「核对模型与输入」，可以展开每个通道的员工名单和回执范围，不会调用模型。选入模板以外的组员会取消只读工具勾选，请核对后再决定是否开启。通道可能重试，预估次数不代表费用上限。

### 单人交接

验收自带项目快照后，在「任务记录」点「编辑草稿」。以后也可以从「派发任务 → 请员工写一份项目交接说明」进入。

1. 脚本名来自该项目最近一次验收的快照。先删去不想发送的内容。草稿打开后，再修改文件或验收其他快照都不会改写它。
2. 选择负责人，需要时点「本单换模型」。点「实测此模型」会单独发送随机码。打开草稿和实测都不会派单。
3. 「确认派发」预计调用一次模型。模型会收到修改后的目标和员工姓名、岗位及岗位说明。本单不带技能或工具回执。实测与派发均可能产生费用。
4. 核对交接说明。自带项目应提到 `start` 和 `test` 两个入口。如果员工声称测试已经通过，请退回修改。快照只能证明清单中有这些声明。

入口需要至少一名未勾选技能的员工，且有可用的脚本名。最多带入 8 个名称，优先保留 `start`、`dev`、`test`、`build`。过长、含空格或特殊字符的名称会略过。只选取一部分时会显示数量。你也可以[自行交办任务](#第一张模型工单)。

以下是自带项目的一次实际交付。Codex CLI 单独实测通过，派单后记录了一次模型调用，结果留待人工验收。

| 派发前 | 员工交付 |
| --- | --- |
| [![已验收脚本名和预计调用次数](brief-draft.png)](brief-draft.png) | [![两行交接说明和待核实事项](brief-result.png)](brief-result.png) |

## 第一张模型工单

**提示「未找到 codex」或「未找到 claude」时**，点「确认派发」旁的提示，选择「本单换模型」。可以选已配置的通道，或在已有兼容服务时点「配置本机模型」。点「应用到本单」保留草稿，员工默认设置不变。

从 v0.21.0 起，办公室加载通道列表时检查命令文件，不运行命令，不调用模型。此检查无法确认登录状态和模型权限。安装命令或修改 PATH 后，在对应终端重启办公室，再点「实测此模型」。历史实测只代表当时的结果，缺失提示不会阻止派单。

先[启动办公室](../README.zh-CN.md#先跑一张真实工单)。在「员工管理」中选择一名员工，点「配置」。每位员工可以单独选模型。

- **Codex CLI 或 Claude Code** 需要事先在启动办公室的环境中安装并登录。可留空模型 ID 使用默认模型。
- **本机模型** 从 v0.9.0 起可以[直接填端口](#本机模型)。
- **其他 HTTP 模型和旧版本** 使用[上方的 JSON 配置示例](#provider-options)。npx 和离线 ZIP 默认读取 `~/.pixel-crew/providers.json`，源码版读取仓库里的 `.data/providers.json`。通过 `--github` 启动时请使用[该仓库的独立目录](actions.md#用像素办公室查看-github-actions)。把示例的模型 ID 换成实际名称，保存后点「重新采集」。通道未出现时，[按提示检查对应条目](help.md#中文排查指南)。

`baseUrl` 填基础地址，不含最终接口路径。按服务选择 `chat`、`responses` 或 `messages`。远程服务请用 HTTPS，将 `keyEnv` 设为存放密钥的环境变量名称。密钥只在启动服务的环境中设置，不要写进仓库。修改环境变量后重启服务。

1. 选好通道和模型，点「实测此模型」。实测发送随机校验码，不带工单或技能正文。通过后点「保存配置」。模型实测和派单均可能产生费用。
2. 点击「派发任务」→「指派员工或协作小组」→「指定员工 · 独立交付」。选刚配置的员工，关闭工具，确保没有勾选私人技能。试着粘贴以下公开案例。

> 给发布负责人写两行说明。Windows 和 Ubuntu 通过，macOS 任务被取消，没有步骤记录。第一行概括已知结果，第二行说明下一步应该检查什么。不要猜测取消原因。

3. 核对员工和预计调用次数，点击「确认派发」。独立办理通常调用模型一次。点员工查看交付，核对两项通过和一项取消。如果写成全部通过，或断言了没有证据的原因，点「退回修改」。若事实准确，下一步也可操作，例如查看运行注释，就可以「批准完成」。[核对原始案例](actions.md#用像素办公室查看-github-actions)

### 本机模型

使用 [v0.9.0 或更新版本](../README.zh-CN.md#先跑一张真实工单)启动办公室。旧版本仍需[配置文件](#provider-options)。

1. 在本机启动可信、免密钥的 Chat Completions 服务。在员工配置中选「本机模型 · Chat」。如果服务地址是 `http://127.0.0.1:11434/v1`，只填端口 **11434**。
2. 点「读取模型列表」才会向这个端口请求 `GET /v1/models`。列表最多显示 200 个不同的有效 ID。没有列表接口时可手填模型 ID。
3. 点「实测此模型」。只有 `POST /v1/chat/completions` 返回匹配的随机码才算通过。保存后按[单人派单流程](#第一张模型工单)试跑。

端口和模型随员工保存。切换通道不会改写配置文件或关闭服务。端口换了服务后请重新实测。本机网关也可能把请求转发到外部，请在派单前核对[数据范围](#data-flow)。

### 加入自己的技能

在办公室数据目录下新建 `skills/release-check/SKILL.md`，写入一条规则，例如「分别列出已证实结果和待核查事项」。重新采集后在员工配置中勾选并保存。技能正文会随任务发给模型，不授予脚本执行权限。岗位说明、目标、启用的工具回执和协作中的上游结果也可能发送给模型。请在派发前核对这些内容。

### 派单前核对

[v0.8.0 及更新版本](../README.zh-CN.md#先跑一张真实工单)按通道和模型分组。展开「接收范围」，可以看到每名员工使用的技能、工具回执的种类和来源。组长复核时能看到组员的回执，组员各自收到自己和组长的回执。页面列出的是来源范围，工具会在任务执行时重新读取数据。

点「实测此模型」可以在草稿里校验通道。每次单独发起一次随机码校验，不带工单目标、岗位说明、技能正文或工具回执，可能产生费用。状态只代表当次结果。v0.7.2 请在员工配置里实测，再打开派单页。

[查看多模型派单截图](dispatch-team.png) · 这次实测里，质量主管和审查 A 共用 Codex CLI，审查 B 使用 Claude Code。预计正式派单调用 4 次，其中 3 次发给 Codex、1 次发给 Claude。后者当次校验超时，因此没有派出这张多人单。

**只给这张工单换模型** · 适用于 [v0.10.0 及更新版本](../README.zh-CN.md#先跑一张真实工单)

1. 在模型卡片上点「本单换模型」。可以选一名员工，或选这张卡片上的全部员工。切换通道和模型后，可先点「实测此模型」。
2. 点「应用到本单」，目标、启动时间和工具选项都会保留。核对「仅本单」旁的员工姓名，展开「接收范围」。如需撤销，重新打开「本单换模型」，选择「恢复员工默认模型」。
3. 确认派发后，返工沿用本单模型。新工单和自动跟进仍使用员工默认配置。通道失败时不会自动切换。

![手机宽度下的派单草稿，经营助理仅本单使用 Codex CLI](job-model-zh.png)

这次在独立办公室里，把经营助理从 Claude Code 临时切到 Codex CLI。首次交付与返工各记录了 1 次 Codex 调用和 1 份项目回执。返工补充说明了清单无法证明脚本是否执行。回读员工档案，默认通道仍是 Claude Code。

**等待期间发生了什么？** 实测时会显示 Claude Code 是否已启动和它报告的重试次数。下图这次复测收到了两次重试通知，最后一次是 HTTP 500。75 秒到期时校验仍未通过，草稿保留，未派单。只要在超时前收到匹配的校验码，重试后也能通过。重试次数不能直接换算成计费请求数。

![Claude Code 实测超时，重试两次，最后一次状态码为 HTTP 500](retry-zh.png)

另一次使用上方公开题目的英文版，[派单前](dispatch.png)预计调用 1 次，[交付后](solo-delivery.png)确有 1 次模型调用，工具回执为 0。随机码校验另计 1 次。员工提出了检查取消记录和重新运行的建议，实际没有重跑，仍待总经理验收。

## 本地队列

从 v0.11.1 起，「自动化」日历按日期显示未到时间的本地工单。到点后，工单移到日历上方的队列。点首单可查看全部待执行工单。「任务记录」搜索结果保留整条队列的排位。等待时间从提交和计划时间中较晚的那个时刻开始计算。

零点前刚到期的外部计划单列在「昨日计划」，超过计划时间 15 分钟后移至「已过期」。这些分组依据文件记录的计划时间，实际执行结果请查看原调度器。

本地一次执行一张工单。已到时间的工单中，催办单优先，同级按计划时间排序，时间相同按提交先后执行。催办不会让未来工单提前启动，也不会打断运行中的工单。员工电脑按同样的顺序显示该员工下一张待执行工单。

**无需模型即可验证。** 在新办公室点「任务记录 → 暂停本地派发」，创建项目快照，启动时间留空。在「暂停等待」中核对工单，点「恢复本地派发」，快照完成后由你验收。暂停状态在重启后保留。暂停期间正在执行的工单和外部调度器继续运行。

## 接入本地计划

在本地办公室打开「自动化 → 预检文件」，选择调度器导出的 JSON。浏览器只检查格式，不上传文件、不写入办公室、不调用模型。遇到重复 id，页面会标出两项的位置。修正后可以再次选择同一文件。预检不会验证执行结果和时间是否属实。

在源码目录也可以运行 `node cli.mjs --check-plans ./export.json`。成功时输出数量、退出码为 0，失败时提示首个问题、退出码为 1。命令不会启动服务。

文件使用 UTF-8 编码，最外层是数组，长度上限为 100 万个 UTF-16 单元。每项必填唯一且稳定的文本 `id` 和非空标题 `title`。上次结果时间 `time` 和下次计划时间 `next` 均为 Unix 毫秒时间戳，未知填 0。

```json
[
  {"id":"build","title":"项目构建","enabled":true,"time":0,"next":0,"status":"等待执行","summary":"本地构建","inProgress":false}
]
```

预检通过后，让原调度器先写同目录的临时文件，关闭后改名替换 `plans.json`。在「自动化」点「重新采集」或等待下一分钟刷新。

| 启动方式 | 读取位置 |
| --- | --- |
| 桌面包或 npx | `~/.pixel-crew/plans.json`，Windows 为 `%USERPROFILE%\.pixel-crew\plans.json` |
| 源码 npm start | `.data/plans.json` |
| 自定义数据目录 | `--data` 或 `CREW_DATA` 所指定目录内的 `plans.json` |
| GitHub 办公室 | 仅读取 Actions |

缺少文件表示未接入，空数组表示已接入但计划数为零。任何一项出错都会整批跳过，修正后重新采集。原调度器负责执行，办公室只展示记录。开启「新记录自动派单」后，新的结果时间可能触发模型核验并产生费用。暂停或执行中的计划不会触发自动跟进。只改标题、摘要时保留原结果时间，员工会更新回执。请勿把旧 id 分配给另一项计划，否则会沿用原来的负责人和自动跟进规则。
