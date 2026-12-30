# Contributing to Pixel Crew

[中文贡献指南](#中文贡献指南) · [Check one order](#check-one-order) · [Run the full suite](#browser-tests) · [Check the desktop ZIP](#offline-desktop-zip)

[Open starter tasks](https://github.com/BingGuanqi/pixel-crew/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) · [Tool Replay](#tool-replay) · [工具回放入门](#工具回放入门)

## Check one order

[Download the source ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip) and extract it, or use a checkout. Run this from the project root with Node.js 24. No npm install, browser or model account is needed.

```sh
node --test tests/office.test.mjs
```

Look for **one passing test** and three checkpoints.

1. The CLI starts a temporary office on loopback. A snapshot of Pixel Crew arrives for review with no approval yet.
2. The test approves only that snapshot and checks the script names `start` and `test`. The office does not run those scripts.
3. A new CLI process reads the same approved delivery. Submitting the original request ID again still leaves one job.

The test removes its temporary office. It does not open your saved jobs. To see the same steps in the browser, try [your first contribution](#first-contribution). To check the automated run on GitHub, open a recent [Test run](https://github.com/BingGuanqi/pixel-crew/actions/workflows/test.yml), choose a platform and expand **Verify dispatch and approval before installing dependencies**.

## Tool replay

Try [the keyboard navigation task](https://github.com/BingGuanqi/pixel-crew/issues/1) with the same public recording used in the README. Check its status first. A [source ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip) and Node.js 24 are enough for the manual check. No install, model or personal log is needed.

```sh
node tools/trace/build.mjs
```

1. Open `pixel-crew-tools.html` in your browser and choose **Open the 7-call recording**.
2. Choose **Peak pending**. At 13 ms one read and two searches are waiting. Click **›** (Next boundary). The read ends at 34 ms, leaving two searches.
3. Use **‹** (Previous boundary) to go back to 13 ms. Tab to the slider. A plain Right arrow should step by one millisecond.
4. Edit `tools/trace/viewer.js` for controls or `tools/trace/index.html` for layout. Rebuild and reload the HTML after each change. Leave generated files and personal logs out of your PR.

With [browser dependencies](#browser-tests) installed, run `node --test tests/trace.test.mjs`. In your PR, give the key sequence and the observed times so a reviewer can repeat your check.

## 工具回放入门

先看[键盘跳转任务](https://github.com/BingGuanqi/pixel-crew/issues/1)是否仍开放，也可以查看[其他入门任务](https://github.com/BingGuanqi/pixel-crew/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22)。用 Node.js 24 在[源码 ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip)解压后的项目根目录执行 `node tools/trace/build.mjs`，无需安装依赖、配置模型或提供个人日志。

1. 打开 `pixel-crew-tools.html`，点「查看 7 次调用实录」。
2. 点「峰值请求数」。第 13 毫秒时，1 次读取和 2 次搜索还在等待。点「› 下一时间点」，读请求在第 34 毫秒结束，只剩 2 次搜索。
3. 点「‹ 上一时间点」回到 13 毫秒。用 Tab 聚焦滑块，单按右箭头应前进 1 毫秒。
4. 修改交互看 `tools/trace/viewer.js`，修改布局看 `tools/trace/index.html`。修改后重新构建并刷新。提交时请排除生成文件和私人日志。

按[浏览器测试](#browser-tests)安装依赖后，用 `node --test tests/trace.test.mjs` 跑相关测试。提交 PR 时写明按键顺序和实际时间点，方便复核。

## First contribution

A useful first report can be as small as one step you could not complete. Try it in a fresh [source ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip) or checkout with Node.js 24. From the repository root, run

```sh
node cli.mjs --data .data/first-check --port 4323 --open
```

Choose **Create snapshot → Run → Approve**, stop the server with Ctrl+C and repeat the command. Open **Jobs**. Can you find the same approved snapshot? This uses the bundled public project and a separate office, with no model account required. Choose another unused directory under `.data/` if you already have a test office there.

[Report a problem](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report.yml) with the step, expected and observed behavior, OS, browser and Node version. For an idea [describe your workflow](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md). If a report already matches your case, add any new reproduction details there. Keep private data, prompts, employee names, credentials, provider URLs, paths and raw logs out of public reports and screenshots.

## Test a change with Node alone

These tests run from the source tree before installing packages. They use local files and loopback fixtures. Pick one file or run the group.

```sh
node --test tests/startup.test.mjs tests/manifest.test.mjs tests/dispatch.test.mjs tests/timing.test.mjs tests/revision.test.mjs tests/skill.test.mjs
```

| What you changed | Source to inspect | Focused test |
| --- | --- | --- |
| Busy ports and stored jobs | `cli.mjs`, `server.mjs` | `tests/startup.test.mjs` |
| Snapshot comparisons | `lib/manifest.mjs` | `tests/manifest.test.mjs` |
| Who receives which tool results | `public/dispatch.js`, `lib/inference.mjs` | `tests/dispatch.test.mjs` |
| Overlapping model calls | `public/timing.js` | `tests/timing.test.mjs` |
| Installed replay skill | `tools/trace/pixel-crew-replay/` | `tests/skill.test.mjs` |
| Revisions and blank lines | `public/revision.js` | `tests/revision.test.mjs` |

For example, change a test fixture to make three calls overlap. The timeline should count that interval once. Check with `node --test tests/timing.test.mjs`.

## 中文贡献指南

### 自动验收一单

解压[源码 ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip)，在项目根目录用 Node.js 24 运行下面的命令。无需安装依赖、打开浏览器或配置模型。

```sh
node --test tests/office.test.mjs
```

成功时有一项测试通过，输出三条记录。

1. 在本机临时办公室派发 Pixel Crew 项目快照，确认交付仍待验收。
2. 测试只批准这张临时工单，核对脚本名 `start` 和 `test`。办公室不运行脚本。
3. 重启后读回原交付，再提交同一个请求，确认只有一张已验收工单。

测试结束后清理临时办公室，不读取已有工单。也可以打开 [GitHub 测试记录](https://github.com/BingGuanqi/pixel-crew/actions/workflows/test.yml)，选择系统，展开 **Verify dispatch and approval before installing dependencies**。

### 在浏览器里手动验收

用 Node.js 24 在新解压的[源码 ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip)或新检出的仓库根目录运行 `node cli.mjs --data .data/first-check --port 4323 --open`。若该目录已有数据，改用 `.data/` 下未使用的子目录。这次测试使用自带项目，无需模型账号。

点「生成快照 → 生成工作单 → 批准完成」，按 Ctrl+C 停止，再用同一命令打开。在「任务记录」中查找刚才批准的快照。[反馈使用问题](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report-zh.yml)时写清操作、预期、实际结果、系统、浏览器和 Node 版本。有同类问题时可在原帖补充复现条件。也可以[提出使用建议](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md)。公开文字和截图中请移除私人数据、提示词、员工名、凭据、模型地址、路径和原始日志。

[更多核心测试](#test-a-change-with-node-alone)也无需安装依赖，覆盖端口占用、快照对比、工具回执分发、并行计时、返工差异和回放技能。例如同时有三次模型调用时，重叠的时段只应计一次，可用 `node --test tests/timing.test.mjs` 验证。修改界面请按下文安装依赖，使用全新办公室和公开输入，在桌面端及 390 像素宽度检查截图。提交 PR 时说明对历史工单和模型输入的影响。

## Replay skill

Run `node tools/trace/pixel-crew-replay/scripts/replay.mjs --example` from a checkout. This uses the timing data from the public seven-call recording. The parser and motion renderer are shared with the HTML player and the portable CLI. Copy only the `pixel-crew-replay` folder to test an isolated installation.

After changing the desk artwork or the public recording, rebuild the skill asset with `node tools/trace/pack.mjs .data/replay --refresh-skill` after setting up Chromium below. Inspect the generated change and run `node --test tests/skill.test.mjs tests/trace.test.mjs`. Keep session files and local exports outside the commit.

## Browser tests

Run the full suite from the repository root

```sh
npm ci
npx playwright install chromium
npm test
```

To focus on one browser workflow after setup, use `node --test tests/local.test.mjs tests/probe.test.mjs` for providers, `node --test tests/github.test.mjs tests/actions.test.mjs` for GitHub, or `node --test tests/workflow.test.mjs` for dispatch and approval. Run `npm test` to include packaging and the icon check.

The release tarball ships a small Lucide subset and its license. After changing icon names in `public/app.js`, run `node tools/build-icons.mjs` and commit the refreshed files. Keep icon names as double-quoted literals so the generator can find them.

The integration tests use temporary directories, a local HTTP fixture and a stub CLI. No model account is required. For UI changes, test both desktop and 390 px width. Attach screenshots from an empty data directory using a public project.

Keep pull requests focused. Include the problem, the steps to verify the change and any impact on stored jobs. Do not add network calls on startup, commit local state or change a user's chosen provider without their action.

## Offline replay

Run `node tools/replay/build.mjs` to generate `pixel-crew-replay.html`. The build checks that both READMEs describe the same recording, embeds its numeric timing and reuses the office renderer. Run `node --test tests/offline-replay.test.mjs` with Chromium installed to check offline imports, exports and language switching. Keep real job files out of the repository.

## Standalone manifest comparison

Run `node tools/build-compare.mjs` from the repository root to generate `pixel-crew-compare.html`. The build inlines the same comparison logic and avatar renderer used by the office. Open the generated file directly in a browser. The HTML template under `tools/` needs the build step.

Run `node --test tests/compare.test.mjs` with Playwright Chromium installed to check offline use, language switching, paste and file recovery, late reads after clearing, and exported data. The report includes entry names, which may themselves be private.

## Offline desktop ZIP

The ZIP includes launchers, a bilingual browser guide and the documentation with screenshots and replays. The CLI archive keeps the guide and text, linking to media on GitHub. Both run on Node 24. Build both from the same clean checkout using Python 3.9+ and Node 24. On macOS or Linux, run from the repository root with fresh output directories

```sh
mkdir -p ../stage ../assets
archive=../stage/$(npm pack --ignore-scripts --silent --pack-destination ../stage)
digest=$(node -e "process.stdout.write(require('node:crypto').createHash('sha256').update(require('node:fs').readFileSync(process.argv[1])).digest('hex'))" "$archive")
python3 -B tools/desktop/build.py "$archive" ../assets/pixel-crew-desktop.zip "$digest" --cli ../assets/pixel-crew.tgz
node tools/actions/build.mjs ../assets/pixel-crew-actions.html
node tools/desktop/check.mjs --release ../assets
```

To rebuild only the ZIP from a published CLI archive, check out the matching release tag for its launchers and media. Run `python3 -B tools/desktop/build.py ../pixel-crew.tgz ../pixel-crew-desktop.zip SHA256` with the published SHA-256 of the TGZ. Use `python` on Windows. Keep the list of documentation files in `package.json` explicit.

Run `node tools/desktop/check.mjs` without arguments to check a fresh pack of the working tree. The test launches the native script in an isolated home directory, approves a local snapshot in Chromium, restarts the office and verifies the same approval. The extracted office also reads a model list and verifies a random challenge against a temporary loopback fixture. It dispatches one job with a different model ID and approves the reply. After the fixture stops, the next launch must restore the default port and model, replay the approved job and export an anonymous SVG without contacting a model. No external model account is used. The test uses the system unzip tool on macOS and Linux. It also tests the source launchers without installed packages. The test intercepts the browser launch and checks that the manual fallback works. It does not test OS file associations, download warnings or code signing.

## Verify a published office

Branch pushes and pull requests test Linux, Windows and Intel macOS. Publishing an office release (tag starting with `v`) runs the suite on Apple silicon (macOS 15) and checks the uploaded assets against the tagged checkout. An independent Linux workflow also downloads and launches the published ZIP, so its result is available even when Apple silicon runners are busy. Tag pushes alone do not repeat the branch suite. Publish the three assets together, after the matching branch checks pass. The release check runs **after publication**. Run it locally on the staged files first.

Open [Verify published office](https://github.com/BingGuanqi/pixel-crew/actions/workflows/verify-release.yml) and choose a run for your tag and platform. Sign in to see the full **Summary** and logs. Check the source link and the rows for tests, downloads and ZIP launch. The automatic Linux check skips the source suite. **No result** means there is no evidence for that step. Check the job annotations before diagnosing a release failure.

Maintainers can choose **Run workflow** on main, enter an exact tag such as `v0.17.1` and select `ubuntu-latest`, `macos-15` or `macos-26`. This runs the suite and checks all three downloads without republishing. The workflow revision can differ from the checked source. Compare the source link in Summary with `git rev-parse 'v0.17.1^{commit}'`. A pass on macOS 26 only covers that platform. Tags before v0.7.0 lack the verification script.

在 [发布检查](https://github.com/BingGuanqi/pixel-crew/actions/workflows/verify-release.yml) 中选择对应版本和平台，登录后打开 **Summary** 查看实际检出的源码、测试、附件下载和桌面包启动结果。自动触发的 Linux 检查会跳过源码测试。**No result** 表示该步骤没有回执。维护者可以在 main 上点 **Run workflow**，输入原标签并选择平台复验。若 macOS 15 没有分配到机器，macOS 26 的结果只能证明后者的运行情况。

With Node 24, Python 3.9+ and Playwright Chromium installed, put `pixel-crew.tgz`, `pixel-crew-desktop.zip` and `pixel-crew-actions.html` in a directory outside the checkout. From the matching source revision with dependencies installed, run on macOS or Linux

```sh
node tools/desktop/check.mjs --release ../release-assets
```

The check compares archive paths, file bytes and executable bits with local builds. It ignores compression and timestamps. It also compares the standalone board byte for byte. Only after all three match does it start the supplied ZIP in a temporary home, approve a local snapshot in Chinese and reopen the same job in English. This check requires the same source revision, including the README files packaged by npm.
