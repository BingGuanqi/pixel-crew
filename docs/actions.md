# A pixel office for GitHub Actions

[Download the HTML file](https://github.com/BingGuanqi/pixel-crew/releases/download/actions-board-v1.1.0/pixel-crew-actions.html) · [中文](#用像素办公室查看-github-actions) · [Full local office](../README.md#quick-start)

Open the downloaded file in a browser. Enter a public GitHub repository as `owner/repo`, paste its GitHub URL or click **Check Pixel Crew**. No installation, token or model required.

Select a branch, then **Needs review → Show failed steps**. Click the job name to see GitHub’s original record. The screenshot below shows [an actual Windows test failure](https://github.com/BingGuanqi/pixel-crew/actions/runs/52269447357/job/161642491700). Step 7 ran `npm test`. The [job record](https://github.com/BingGuanqi/pixel-crew/actions/runs/52269447357) contains the installation timeout. The board identifies the step. Diagnosing the cause still requires the logs.

![A failed Windows run with step 7 highlighted in the Actions board](actions.png)

## Save a snapshot

Select **Snapshot PNG** to preview the last query. The card covers all returned branches, including other outcomes such as skipped and cancelled runs. The strip reads from oldest to newest. Blue means in flight, orange needs review, green passed and grey covers other outcomes.

Choose **Hide repository name** to omit the project name. Branch names, commit titles and logs are always excluded. **Download PNG** saves a 1200 × 630 image locally. It makes no additional request and publishes nothing. Counts and UTC time remain visible. This is a dated snapshot, so query again for an updated report.

![Pixel Crew snapshot from 25 real GitHub Actions runs](actions-card.png)

- **Scope.** One query reads up to 50 recent runs across branches. Branch filters apply to these results. In flight includes queued runs. Needs review includes failures, timeouts, startup failures and action-required runs. Cancelled, neutral and skipped runs remain in All runs. Counts describe historical runs, including failures superseded by later successes.
- **Network.** Opening the file makes no API calls. Querying sends the repository name to GitHub. Expanding a failure reads up to 100 jobs from the selected attempt. No credentials, logs or automated retries. Data stays in memory until you refresh or close the page. GitHub can rate-limit anonymous requests.
- **Build.** Run `node tools/actions/build.mjs` from the repository root. The generated HTML includes the office and avatar renderers and the MIT license. Use `node --test actions.test.mjs` with Playwright Chromium for the deterministic offline tests.

## 用像素办公室查看 GitHub Actions

[下载单文件看板](https://github.com/BingGuanqi/pixel-crew/releases/download/actions-board-v1.1.0/pixel-crew-actions.html) · [启动完整办公室](../README.zh-CN.md#先跑一张真实工单)

用浏览器打开下载的 HTML，输入公开仓库名或 GitHub 仓库网址。也可以直接点「查看 Pixel Crew」。无需安装 Node.js、登录或配置模型。

选择分支，点「需关注」→「查看失败步骤」，再点击任务名打开 GitHub 原始记录。上图来自[一次真实的 Windows 测试](https://github.com/BingGuanqi/pixel-crew/actions/runs/52269447357/job/161642491700)。看板定位到第 7 步 `Run npm test`，结合原始日志才能确认包安装超时。

每次读取最近最多 50 条跨分支记录，分支筛选仅作用于这批结果。进行中包含排队记录，需关注包含失败、超时、启动失败和需要操作的记录。取消、中立和跳过的记录在「全部记录」中。历史失败会保留，即便后续构建已经通过。

打开文件时不联网。主动查询会把仓库名发送给 GitHub，展开详情会按对应的运行编号和重跑批次查询前 100 个任务。看板不带登录凭据、不读取日志、不后台轮询。刷新或关闭页面会清空结果。匿名请求可能受 GitHub 限流。


### 保存状态图

点击「生成状态图」预览上一次查询的全部分支，底部色块从早到晚排列。蓝色代表进行中，橙色代表需关注，绿色代表通过，灰色代表取消、跳过等其他结果。

勾选「隐藏仓库名」可省略项目名称。图片始终不包含分支名、提交标题和日志。点击「下载 PNG」在本机保存 1200 × 630 图片，不会额外请求或自动发布。图片保留统计数字和 UTC 时间，需要最新状态时请重新查询。

![隐藏仓库名后的真实运行快照](actions-card-zh.png)
