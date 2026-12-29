# Contributing to Pixel Crew

Please report a reproducible workflow with the Node version, OS, browser and expected behavior. Remove private plans, model output, credentials and paths from examples and screenshots.

To launch a source checkout with Node 24, run `node cli.mjs --data .data --open`. No packages need to be installed to start the office.

To develop and run tests, start in the repository root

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

Run `node tools/desktop/check.mjs` without arguments to check a fresh pack of the working tree. The test launches the native script in an isolated home directory, approves a local snapshot in Chromium, restarts the office and verifies the same approval. The extracted office also reads a model list and verifies a random challenge against a temporary loopback fixture. The next launch must restore the same port, model and receipt. No external model account is used. The test uses the system unzip tool on macOS and Linux. It also tests the source launchers without installed packages. The test intercepts the browser launch and checks that the manual fallback works. It does not test OS file associations, download warnings or code signing.

## Verify a published office

Branch pushes and pull requests test Linux, Windows and Intel macOS. Publishing an office release (tag starting with `v`) runs the suite on Apple silicon (macOS 15) and checks the uploaded assets against the tagged checkout. An independent Linux workflow also downloads and launches the published ZIP, so its result is available even when Apple silicon runners are busy. Tag pushes alone do not repeat the branch suite. Publish the three assets together, after the matching branch checks pass. The release check runs **after publication**. Run it locally on the staged files first.

To verify a published office again without republishing it, open **Actions → Verify published office → Run workflow** on main and supply the exact tag, for example `v0.7.0`. The job checks out that tag, so later changes to the main branch do not affect the comparison. Tags before v0.7.0 lack the verification script.

With Node 24, Python 3.9+ and Playwright Chromium installed, put `pixel-crew.tgz`, `pixel-crew-desktop.zip` and `pixel-crew-actions.html` in a directory outside the checkout. From the matching source revision with dependencies installed, run on macOS or Linux

```sh
node tools/desktop/check.mjs --release ../release-assets
```

The check compares archive paths, file bytes and executable bits with local builds. It ignores compression and timestamps. It also compares the standalone board byte for byte. Only after all three match does it start the supplied ZIP in a temporary home, approve a local snapshot in Chinese and reopen the same job in English. This check requires the same source revision, including the README files packaged by npm.
