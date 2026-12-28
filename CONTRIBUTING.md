# Contributing to Pixel Crew

Please report a reproducible workflow with the Node version, OS, browser and expected behavior. Remove private plans, model output, credentials and paths from examples and screenshots.

Use Node 24. From the repository root run

```sh
npm ci
npx playwright install chromium
npm test
```

The integration tests use temporary directories, a local HTTP fixture and a stub CLI. No model account is required. For UI changes, test both desktop and 390 px width. Attach screenshots from an empty data directory using a public project.

Keep pull requests focused. Include the problem, the steps to verify the change and any impact on stored jobs. Do not add network calls on startup, commit local state or change a user's chosen provider without their action.
