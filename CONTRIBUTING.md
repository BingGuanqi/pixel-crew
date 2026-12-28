# Contributing to Pixel Crew

Please report a reproducible workflow with the Node version, OS, browser and expected behavior. Remove private plans, model output, credentials and paths from examples and screenshots.

Use Node 24. From the repository root run

```sh
npm ci
npx playwright install chromium
npm test
```

The release tarball ships a small Lucide subset and its license. After changing icon names in `public/app.js`, run `node tools/build-icons.mjs` and commit the refreshed files. Keep icon names as double-quoted literals so the generator can find them.

The integration tests use temporary directories, a local HTTP fixture and a stub CLI. No model account is required. For UI changes, test both desktop and 390 px width. Attach screenshots from an empty data directory using a public project.

Keep pull requests focused. Include the problem, the steps to verify the change and any impact on stored jobs. Do not add network calls on startup, commit local state or change a user's chosen provider without their action.

## Standalone manifest comparison

Run `node tools/build-compare.mjs` from the repository root to generate `pixel-crew-compare.html`. The build inlines the same comparison logic and avatar renderer used by the office. Open the generated file directly in a browser. The HTML template under `tools/` needs the build step.

Run `node --test compare.test.mjs` with Playwright Chromium installed to check offline use, language switching, invalid inputs and exported data. The report includes entry names, which may themselves be private.

## Offline desktop ZIP

The ZIP wraps the approved npm tarball with the three files in `tools/desktop/` named `Start.cmd`, `Start.command` and `START-HERE.txt`. Users only need Node.js 24. Building the ZIP requires Python 3.9 or newer.

Download `pixel-crew.tgz` from the intended release. Use the SHA-256 of the **TGZ** from that release to check the input. For v0.5.2, run these commands from the repository root with the download in the parent folder. On Windows use `python` in place of `python3`.

```sh
python3 tools/desktop/build.py ../pixel-crew.tgz ../pixel-crew-desktop.zip 0a4476b1a3970a64faf3131cad9fc608f894bd64ae740f4e01787632c4a27b04
node tools/desktop/check.mjs ../pixel-crew.tgz 0a4476b1a3970a64faf3131cad9fc608f894bd64ae740f4e01787632c4a27b04
```

Run `node tools/desktop/check.mjs` without arguments to check a fresh pack of the working tree. The test launches the native script in an isolated home directory, approves a local snapshot in Chromium, restarts the office and verifies the same approval. The test uses the system unzip tool on macOS and Linux. It does not cover OS-specific download warnings or code signing.

## Verify a published office

Branch pushes and pull requests test Linux, Windows and Intel macOS. Publishing an office release (tag starting with `v`) runs the suite on Apple silicon and checks the uploaded assets against the tagged checkout. An independent Linux workflow also downloads and launches the published ZIP, so its result is available even when Apple silicon runners are busy. Tag pushes alone do not repeat the branch suite. Publish the three assets together, after the matching branch checks pass. The release check runs **after publication**. Run it locally on the staged files first.

To verify a published office again without republishing it, open **Actions → Verify published office → Run workflow** on main and supply the exact tag, for example `v0.7.0`. The job checks out that tag, so later changes to the main branch do not affect the comparison. Tags before v0.7.0 lack the verification script.

With Node 24, Python 3.9+ and Playwright Chromium installed, put `pixel-crew.tgz`, `pixel-crew-desktop.zip` and `pixel-crew-actions.html` in a directory outside the checkout. From the matching source revision with dependencies installed, run on macOS or Linux

```sh
node tools/desktop/check.mjs --release ../release-assets
```

The check compares archive paths, file bytes and executable bits with local builds. It ignores compression and timestamps. It also compares the standalone board byte for byte. Only after all three match does it start the supplied ZIP in a temporary home, approve a local snapshot in Chinese and reopen the same job in English. This check requires the same source revision, including the README files packaged by npm.
