# Models, Skills and scheduled work

## Find your data

The npx launcher stores jobs, settings and optional inputs in `~/.pixel-crew/`. For npx, replace every `.data/` below with `~/.pixel-crew/`. The source checkout uses `.data/` inside the repository. Set `CREW_DATA` to an absolute directory to override either default. Stop the current server and back up that directory before changing versions.

Append `--project .` to the npx command to read your current Node project. Without it, the first snapshot reads Pixel Crew’s own manifest. Use `--data DIR` for a separate office or `--port 4322` to change the listening port. Run with `--help` to see the options.

## Snapshot comparisons

The reference is the most recently approved successful project snapshot with comparable data at collection time. Pending jobs, failed reads and snapshots from before v0.5.0 cannot become the reference. Approving an older comparable job later makes it the new reference. Existing reports retain their original comparison.

Projects are matched by resolved directory and package name. Moving or renaming a project starts a new history. The launcher's own bundled manifest uses a stable identity across npm caches. The local job store includes project and package metadata, entry names and SHA-256 fingerprints of script commands and dependency declarations. Keep it private. Raw commands and dependency values are omitted from snapshots. Only `scripts`, `dependencies` and `devDependencies` are compared. This does not inspect lockfiles, installed versions or source changes.

## Start with a single agent

Open **Team**, choose an employee, then **Settings**. Choose a provider and a model. **Test model** sends a random challenge without your job or skills. A successful check means that model returned the expected code on that request. A CLI default can change, so repeat the check after changing profiles. Save with **Save**.

Choose **New job → Assign to agents → Solo · one agent** to run a solo task. Ask for a specific result, such as “Write three release-note bullets from this changelog.” Check the prompt before sending. One solo dispatch uses one model call. A department of two reviewers plus one lead typically makes four calls and up to three extra calls for an automatic revision. Retries and manual returns can add costs.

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

## Optional automation feed

An external scheduler can write an array to `.data/plans.json`. Each entry needs a unique stable string ID and title. Times are Unix milliseconds. A zero indicates no known timestamp.

```json
[
  {"id":"build","title":"Build","enabled":true,"time":0,"next":0,"status":"pending","summary":"Local build","inProgress":false}
]
```

The server reads the file every minute. Write the full file atomically. Invalid rows invalidate the batch. A missing file means no feed is connected. The calendar shows one next run per enabled plan. To trigger a model review when a later result arrives, explicitly enable **Auto-review new runs…** for that plan. Update time only for a new result. Disabled or in-progress entries do not trigger model reviews. The original scheduler remains responsible for execution.

## Local state

Use a dedicated, trusted desktop account. The local API has no authentication. Do not proxy or expose it. Stopping the server stops polling. On restart, overdue queued work may run and interrupted jobs are marked failed. Back up the data directory before upgrading. For a fresh start, use an empty CREW_DATA directory.
