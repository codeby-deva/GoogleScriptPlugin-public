# Security

## Reporting

Open a GitHub issue at https://github.com/codeby-deva/GoogleScriptPlugin-public/issues for a vulnerability that is not actively exploitable against someone else. Do not include a clasp token, a `client_secret`, or mailbox contents in the report.

## How the run stays private

`run_function` pushes the local project, then calls the script's HEAD `/dev` URL with the clasp access token. Before the push it writes `_googleScriptsRunner.js` and sets `appsscript.json` `webapp.access` to `MYSELF` and `webapp.executeAs` to `USER_DEPLOYING`. Requests without that login get a Google sign-in page.

The runner refuses function names that end in `_`. It refuses to install if the project already defines `doGet`. Do not create a public web app deployment for a project that contains the runner. Anyone you add as an editor of the script can call a top-level function through `/dev`.

`projectDir` must stay inside your home directory or the current working directory. `rootDir` in `.clasp.json` must stay inside the project.

## Supply chain

`scripts/clasp-mcp.sh` starts `npx -y @google/clasp@3.4.1 mcp`. The version is exact. There is no `.npmrc` and no custom registry. The `run` server is the source file `scripts/run-mcp.mjs` in this repository.

## What this plugin does not do

It does not ask for a Google Cloud billing account. It does not embed OAuth client secrets. It does not phone home to the plugin author.

The Apps Script API switch at https://script.google.com/home/usersettings is a free account setting. Turning on Cloud billing is a different action. Do not enable it for this plugin.
