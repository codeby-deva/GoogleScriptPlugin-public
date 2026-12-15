# Google Scripts

Follow `skills/google-scripts/SKILL.md`. This version writes `GmailApp` scripts only.

The agent writes the script, pushes it with clasp, runs it with `run_function`, and checks the result. Do not ask the user to open the Apps Script editor.

Setup is `npx @google/clasp login` and the free Apps Script API switch at https://script.google.com/home/usersettings. Do not enable Cloud billing. Do not create a public web app. `run_function` keeps the web app at `MYSELF` and `USER_DEPLOYING`.

Use `https://www.googleapis.com/auth/gmail.modify` for search, labels, archive, trash, and mark-read. Add `https://www.googleapis.com/auth/gmail.send` only when the user asks to send mail. Add `https://www.googleapis.com/auth/script.scriptapp` only for triggers.

Keep `.clasprc.json` and `client_secret.json` out of git.
