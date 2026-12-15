---
name: google-scripts
description: >-
  Writes Gmail automations as Google Apps Script, syncs them with clasp, runs
  them as the script owner, and checks the result. Use when the user wants a
  Google Script for Gmail, a mailbox job that should run again or on a
  schedule, clasp push or pull, or mentions Google Scripts, Apps Script, or
  GmailApp. A one-off live mailbox action belongs to a Gmail tool instead.
---

# Google Scripts

This version writes `GmailApp` scripts only. If the user asks for Sheets, Docs, Calendar, Drive, or Slides, say that service waits for a later version.

The agent does the whole loop. It writes the script, pushes it, runs it with `run_function`, and checks the result. Do not ask the user to click Run in the editor or to look at their mailbox.

## Setup the user does once

1. `npx @google/clasp login` in a terminal, signed in to the Google account that will own the scripts.
2. Turn on the Apps Script API at https://script.google.com/home/usersettings. That switch does not cost money.

Nothing in this plugin needs a Google Cloud project, a billing account, or a payment method. Do not enable Cloud billing.

## Write the script

- `GmailApp.search(query, start, max)` finds threads. It returns at most `max` threads per call.
- `GmailApp.moveThreadsToTrash(threads)`, `GmailApp.moveThreadsToArchive(threads)`, and `label.addToThreads(threads)` change up to 100 threads in one call.
- `thread.markRead()` marks a thread read. `GmailApp.createDraft(recipient, subject, body)` leaves a draft.
- Call `GmailApp.sendEmail` only after the user asks to send.

Declare scopes in `appsscript.json`. Use `https://www.googleapis.com/auth/gmail.modify` for search, labels, archive, trash, and mark-read. Add `https://www.googleapis.com/auth/gmail.send` only when the script sends mail. Add `https://www.googleapis.com/auth/script.scriptapp` only when the script creates triggers. Scope names are at [Scopes](https://developers.google.com/apps-script/concepts/scopes). Quotas are at [Quotas](https://developers.google.com/apps-script/guides/services/quotas). Do not invent quota numbers.

The runtime is V8. Node modules are unavailable inside the script. Set `runtimeVersion` to `V8`.

Shape every function the agent will run this way:

- It is a top-level function. Names that end in `_` are private and `run_function` refuses them.
- It works in batches and stops itself before 5 minutes, because Google ends a run at 6 minutes.
- It returns a short summary string that says whether work remains, for example `Finished. Trashed 0 threads.` or `Trashed 300 threads. More remain.`
- It does not define `doGet`. `run_function` adds its own `doGet` in `_googleScriptsRunner.js`.

Add a read-only checker next to any function that changes mail, for example one that returns how many threads still match the query. The agent runs it after the job.

## Sync

Clasp tools are `create_project`, `clone_project`, `pull_files`, `push_files`, and `list_projects`. `push_files` overwrites the remote project with the local files and needs a directory with `.clasp.json`. That file holds the script id and is gitignored. Copy `examples/gmail-labeler/.clasp.json.example` and replace `YOUR_SCRIPT_ID`. Keep `.clasprc.json` and `client_secret.json` out of git. `examples/clasprc.json.example` shows the shape with placeholders only.

## Run and check

`run_function` takes `projectDir`, `functionName`, and optional `args`. It pushes the local project first, then runs the function on the latest pushed code and returns the return value and `Logger.log` output. It calls the script's private `/dev` URL with the clasp login. No public URL is created.

1. Call `run_function` with the job function.
2. If the result says work remains, call it again. Repeat until the result says the job is done.
3. Run the read-only checker with `run_function`. If a Gmail search tool is installed, also search with the same query the script used.
4. Report the numbers you saw. A normal Gmail search includes archived mail and excludes Trash. An inbox count of 0 does not mean matching mail is gone.

When `run_function` says the owner has not approved the script's scopes, open the `/dev` URL it gives in the browser where the script owner is signed in, and ask the user to approve that one screen. This happens once per new set of scopes. It is free and does not turn on billing. Then call `run_function` again.

When `run_function` says the Apps Script API is off, ask the user to turn it on at https://script.google.com/home/usersettings. That switch does not cost money. Do not enable Cloud billing.

## Schedule

For a job that should keep running, write an installer function that deletes any trigger with the same handler and then calls `ScriptApp.newTrigger(handler).timeBased().everyHours(n).create()`. Declare the `script.scriptapp` scope and run the installer with `run_function`. Write a matching remover function so the agent can turn the schedule off.
