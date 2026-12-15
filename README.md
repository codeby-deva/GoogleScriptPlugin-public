# Google Scripts Plugin

Your agent writes Gmail automations in Google Apps Script, pushes them with [clasp](https://github.com/google/clasp), runs them as you, and checks the result. You do not open the Apps Script editor, click Run, or read execution logs.

It works in Cursor, Claude Code, Codex, GitHub Copilot CLI, and Gemini CLI. It writes `GmailApp` scripts only in this version.

## What you set up once

You need Node.js 20 or newer on macOS or Linux.

1. Run `npx @google/clasp login` and sign in with the Google account that should own the scripts. A local `.clasp.json` holds the script id. Copy `examples/gmail-labeler/.clasp.json.example` and replace `YOUR_SCRIPT_ID`. Do not commit `.clasp.json` or `.clasprc.json`.
2. Turn on the Apps Script API at [Apps Script settings](https://script.google.com/home/usersettings). The switch does not cost money.

The first time a script uses a new Gmail permission, the agent opens one Google approval screen for you. You approve it once per script.

The plugin needs no Google Cloud project, no billing account, and no payment method.

## Install

**Cursor.** Install **Google Scripts Plugin** from the Cursor Marketplace. To try a local copy, put this folder at `~/.cursor/plugins/local/google-scripts` and reload the window.

**Claude Code.**

```bash
claude plugin marketplace add codeby-deva/GoogleScriptPlugin-public
claude plugin install google-scripts@google-scripts
```

**Codex.**

```bash
codex plugin marketplace add codeby-deva/GoogleScriptPlugin-public
```

Then install **Google Scripts Plugin** from that marketplace in the Plugins Directory.

**GitHub Copilot CLI.** GitHub App Copilot Extensions are closed. Install this repository as a plugin marketplace:

```bash
copilot plugin marketplace add codeby-deva/GoogleScriptPlugin-public
copilot plugin install google-scripts@google-scripts
```

**Gemini CLI.**

```bash
gemini extensions install https://github.com/codeby-deva/GoogleScriptPlugin-public
```

Listing steps for each marketplace are in [docs/MARKETPLACES.md](docs/MARKETPLACES.md). Privacy is in [PRIVACY.md](PRIVACY.md). Security notes are in [SECURITY.md](SECURITY.md).

## Try it

Ask your agent:

> Write an Apps Script that labels unread Gmail from the last week, run it, and tell me how many threads it labeled.

The agent creates a project with clasp, writes the script, calls `run_function`, and reports the count that a read-only checker function returned. `examples/gmail-labeler` is that script.

## Tools

The `clasp` server is the official `@google/clasp@3.4.1` MCP server. It provides `create_project`, `clone_project`, `pull_files`, `push_files`, and `list_projects`.

The `run` server in `scripts/run-mcp.mjs` provides `run_function`. It pushes the local project, then calls the function through the script's `/dev` web app URL with your clasp login. That URL runs the latest pushed code and only answers the script's owner and editors. Requests without your login get a Google sign-in page.

To answer that URL, `run_function` adds `_googleScriptsRunner.js` to the project and sets `webapp` in `appsscript.json` to `MYSELF` and `USER_DEPLOYING`. The runner calls the named top-level function and returns its result and `Logger.log` output as JSON. It refuses function names that end in `_`. It stops if the project already defines `doGet`.

## Limits

- Google ends one run after 6 minutes. Scripts in this plugin work in batches and return whether work remains, and the agent calls them again.
- The runner file stays in the project. Anyone you make an editor of the script can call any top-level function through `/dev`. Do not create a public web app deployment for a project that contains the runner.
- Windows is not supported yet, because the servers start through shell scripts.

## Data

The plugin talks only to Google. It reads the clasp login in `~/.clasprc.json`, refreshes it with Google when it expires, and sends it to `script.googleapis.com` and `script.google.com`. Keep `.clasprc.json` and `client_secret.json` out of git. The example script asks for `https://www.googleapis.com/auth/gmail.modify` and no other scope. [PRIVACY.md](PRIVACY.md) is the data-handling statement.

## Check

```bash
node scripts/check-plugin.mjs
```

The checker validates the manifests for all three hosts and runs `run_function` against a fake Google server. It prints one `ok` line per check.

## License

MIT
