# Privacy and data handling

Google Scripts Plugin runs on your computer. It does not operate a server, and it does not send mailbox contents to the plugin author.

## What it accesses

The plugin helps an agent write Google Apps Script that calls `GmailApp` in your Google account. Those scripts can read and change mail only after you approve the script's OAuth scopes in Google's own screen.

The default example uses one scope, `https://www.googleapis.com/auth/gmail.modify`, which covers search, labels, archive, trash, and mark-read. Add `https://www.googleapis.com/auth/gmail.send` only for a script that sends mail. Add `https://www.googleapis.com/auth/script.scriptapp` only for a script that creates triggers. Scope names are documented by Google at https://developers.google.com/apps-script/concepts/scopes.

## Where credentials live

`npx @google/clasp login` stores a clasp login on your machine, normally at `~/.clasprc.json`. The `run` tool reads that file, refreshes the access token with Google when it expires, and sends the access token only to `script.googleapis.com` and `script.google.com`. The refresh uses `https://oauth2.googleapis.com/token`.

`.clasp.json` (the script id), `.clasprc.json`, `client_secret.json`, `creds.json`, `credentials.json`, and service-account files are gitignored. Do not commit them. `examples/gmail-labeler/.clasp.json.example` and `examples/clasprc.json.example` are placeholders only.

## What leaves your machine

- Clasp and the `run` tool talk to Google APIs with your clasp login.
- The plugin author receives no telemetry, no mailbox copy, and no token.
- `npx` may download the pinned package `@google/clasp@3.4.1` from the public npm registry the first time a tool starts.

The script's `/dev` URL answers only the script owner and editors. The plugin sets that web app to `MYSELF` and `USER_DEPLOYING`. It does not create a public deployment.

## Retention

The plugin does not keep a copy of your mail. Gmail data stays in Google. The clasp login stays in the local file clasp created until you delete it or run clasp logout. A script project the agent creates stays in your Google account until you delete that project.

## Contact

Questions about this plugin: https://github.com/codeby-deva/GoogleScriptPlugin-public/issues

Google's handling of Gmail and Apps Script data is covered by Google's own policies. This file covers the plugin only.
