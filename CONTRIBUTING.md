# Contributing to Pixel Crew

[中文贡献指南](#中文贡献指南) · [Run the full suite](#browser-tests) · [Check the desktop ZIP](#offline-desktop-zip)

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
node --test tests/startup.test.mjs tests/manifest.test.mjs tests/dispatch.test.mjs tests/timing.test.mjs tests/revision.test.mjs
```

| What you changed | Source to inspect | Focused test |
| --- | --- | --- |
| Busy ports and stored jobs | `cli.mjs`, `server.mjs` | `tests/startup.test.mjs` |
| Snapshot comparisons | `lib/manifest.mjs` | `tests/manifest.test.mjs` |
| Who receives which tool results | `public/dispatch.js`, `lib/inference.mjs` | `tests/dispatch.test.mjs` |
| Overlapping model calls | `public/timing.js` | `tests/timing.test.mjs` |
| Revisions and blank lines | `public/revision.js` | `tests/revision.test.mjs` |

For example, change a test fixture to make three calls overlap. The timeline should count that interval once. Check with `node --test tests/timing.test.mjs`.

## 中文贡献指南

用 Node.js 24 在新解压的[源码 ZIP](https://github.com/BingGuanqi/pixel-crew/archive/refs/heads/main.zip)或新检出的仓库根目录运行 `node cli.mjs --data .data/first-check --port 4323 --open`。若该目录已有数据，改用 `.data/` 下未使用的子目录。这次测试使用自带项目，无需模型账号。

点「生成快照 → 生成工作单 → 批准完成」，按 Ctrl+C 停止，再用同一命令打开。在「任务记录」中查找刚才批准的快照。[反馈使用问题](https://github.com/BingGuanqi/pixel-crew/issues/new?template=report-zh.yml)时写清操作、预期、实际结果、系统、浏览器和 Node 版本。有同类问题时可在原帖补充复现条件。也可以[提出使用建议](https://github.com/BingGuanqi/pixel-crew/issues/new?template=feedback.md)。公开文字和截图中请移除私人数据、提示词、员工名、凭据、模型地址、路径和原始日志。

[上方五组测试](#test-a-change-with-node-alone)无需安装依赖，依次检查端口占用、快照对比、工具回执分发、并行计时和返工差异。例如同时有三次模型调用时，重叠的时段只应计一次，可用 `node --test tests/timing.test.mjs` 验证。修改界面请按下文安装依赖，使用全新办公室和公开输入，在桌面端及 390 像素宽度检查截图。提交 PR 时说明对历史工单和模型输入的影响。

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
