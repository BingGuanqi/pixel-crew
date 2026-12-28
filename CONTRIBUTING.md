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
