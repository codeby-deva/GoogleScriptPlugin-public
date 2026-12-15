# Marketplace submission

This file is the manual checklist. Nothing in the repository files a listing, opens a store account, or contacts a marketplace.

Docs below were checked on 14 December 2026. Confirm each form on the day you submit. Where a page gives no fee and no review-time promise, this file says so instead of guessing.

Shared listing URLs, on the `main` branch:

- Repository: https://github.com/codeby-deva/GoogleScriptPlugin-public
- Privacy: https://github.com/codeby-deva/GoogleScriptPlugin-public/blob/main/PRIVACY.md
- License: https://github.com/codeby-deva/GoogleScriptPlugin-public/blob/main/LICENSE
- Support: https://github.com/codeby-deva/GoogleScriptPlugin-public/issues

Turn on GitHub Issues before you use the support URL. If you submit from another branch, change `main` in the privacy and license URLs, including `privacyPolicyURL` and `termsOfServiceURL` in `.codex-plugin/plugin.json`.

The plugin version is `0.3.0` in every manifest.

## 1. Shared foundation

Already in the repo: MIT `LICENSE`, `README.md`, `PRIVACY.md`, `SECURITY.md`, pinned clasp `3.4.1`, gitignored clasp and client-secret files, and `node scripts/check-plugin.mjs`. The logo is `assets/logo.svg`. Real screenshots are not in git. See `assets/screenshots/README.md`. Run the checker locally. There is no GitHub Actions workflow.

OAuth used by the example is only `https://www.googleapis.com/auth/gmail.modify`. `gmail.send` and `script.scriptapp` stay out of a script until that script sends mail or creates a trigger.

## 2. Cursor Marketplace

Docs: https://cursor.com/docs/plugins and https://cursor.com/docs/reference/plugins (Plugins reference, checked 14 December 2026). Submit at https://cursor.com/marketplace/publish while signed in to Cursor.

This repo is one plugin at the root, so it keeps `.cursor-plugin/plugin.json` and does not add `.cursor-plugin/marketplace.json`. The template says a single-plugin repo should omit that marketplace file. `mcpServers` stays pinned to `./mcp.json` so a marketplace clone does not start `.mcp.json` instead. That mix-up is tracked in https://github.com/cursor/plugins/issues/252.

Cursor does not expand `${PLUGIN_ROOT}` in `mcp.json`. The launch lines stay `${CURSOR_PLUGIN_ROOT}/scripts/clasp-mcp.sh` and `${CURSOR_PLUGIN_ROOT}/scripts/run-mcp.sh`.

### You do this

1. Merge the pull request, or submit the public git URL of the commit you want reviewed.
2. Confirm the repository is public. Marketplace plugins must be open source. MIT is an allowed license. GPL-family licenses are not.
3. Sign in at https://cursor.com/marketplace/publish and submit the repository link.
4. Install once from `~/.cursor/plugins/local/google-scripts` and reload the window before you rely on the listing.
5. There is no submission fee on the publish docs. Review is manual, including later updates. The docs do not promise a review time.
6. Optional: replace `assets/screenshots/README.md` with the captures listed there if the reviewer asks for images.

### Blocked tonight

Nothing in the package itself. You still have to be the one who submits. A reviewer may ask about the executable shell scripts. They are the clasp and run launchers, and they are required for the current workflow.

## 3. Claude / Anthropic directory

Docs: https://code.claude.com/docs/en/plugins/publish, https://claude.com/docs/plugins/submit, and https://claude.com/docs/plugins/pre-submission-checklist (checked 14 December 2026).

Your own marketplace is already `.claude-plugin/marketplace.json` with `source` `"./"`. People can add it without a directory listing:

```bash
claude plugin marketplace add codeby-deva/GoogleScriptPlugin-public
claude plugin install google-scripts@google-scripts
```

Anthropic's directory is a separate portal. Do not open a pull request on `anthropics/claude-plugins-official`. That repository does not take third-party plugins.

### You do this

1. Use a paid Claude plan that can submit (Pro, Max, Ultra, or a Team or Enterprise owner, or an Enterprise role with Directory permission). That is a subscription you already need, not a separate listing fee. The docs do not publish a review-time promise.
2. Connect the GitHub account that can push this repository at https://claude.ai/directory/manage.
3. Submit new, choose Plugin bundle, repository `codeby-deva/GoogleScriptPlugin-public`, plugin path empty (the manifest is at the repo root), branch `main` or the tag you want followed.
4. Run Validate. Fix every finding marked Blocking, push, and validate again. The report is for one commit.
5. On the data-handling step, answer from `PRIVACY.md`: local clasp login, Google APIs only, no author server, scopes limited as that file says.
6. Local check, if you have Claude Code: `claude plugin validate . --strict`.

### Likely review holds, not package bugs

The pre-submission checklist holds a plugin for a person when a launcher such as `npx` runs a pinned package, and when a shell script starts another program. `scripts/clasp-mcp.sh` runs `npx -y @google/clasp@3.4.1 mcp` on purpose, including the path search for Node. Replacing that with a spec-only `node` command would drop the path search this plugin uses today. Expect the findings "Runs a pinned npx or uvx package" and "Scripts the validator couldn't follow". An exact version avoids the blocking "Can't confirm which code runs" finding. If your organization is Verified, the same `npx` line inside an MCP script can be refused under "Installs code in a way the directory can't check" unless the server command is `npx` with a committed npm lockfile. That lockfile form is not in this repo, because it would replace the current launcher.

The names `google-scripts` and "Google Scripts Plugin" may be held as a known brand or a generic name. Do not rename them in a hurry. The install id is already `google-scripts@google-scripts`. If the portal says the name is taken, pick a new name and update every manifest's `name` together.

`claude plugin validate` does not check the directory rules. A clean local run is not portal approval.

## 4. OpenAI ChatGPT and Codex

Docs: https://developers.openai.com/plugins/build/plugins, https://developers.openai.com/plugins/deploy/submission, and https://developers.openai.com/plugins/deploy/desktop-only (checked 14 December 2026).

Codex and the ChatGPT desktop app can install this repo without a public directory entry:

```bash
codex plugin marketplace add codeby-deva/GoogleScriptPlugin-public
```

The repo marketplace is `.agents/plugins/marketplace.json`. OpenAI-specific listing fields are on `.codex-plugin/plugin.json` because this package does not set `extensions.com.openai` in a root `plugin.json`. OpenAI uses that object instead of the Codex file when both exist, and it does not merge them. A root `plugin.json` was left out so Cursor keeps loading `.cursor-plugin/plugin.json`, including rules and the pinned `mcp.json`.

There is no public remote MCP URL. The tools are local stdio processes that use the clasp file on the user's machine. Do not host a proxy that stores clasp tokens.

### Public directory, if you want it

1. Create or choose an OpenAI Platform organization and project. An owner submits, or a member with Apps Management Write. Complete individual or business verification. The submission page does not state a fee. It does not promise a review time. Feedback arrives by email.
2. Local MCP submissions are limited to organizations OpenAI has allowlisted. In organization settings, copy the organization id, send it to your OpenAI representative, and wait for allowlisting. There is no public self-serve form for that allowlist in the desktop-only doc.
3. Zip the plugin (include `skills/`, `.codex-plugin/plugin.json`, `.mcp.json`, `scripts/`, and `assets/`). Do not put `.clasprc.json` or any secret in the zip.
4. Open https://platform.openai.com/plugins, Create plugin, choose Skills only, upload the zip. The Skills only path keeps MCP settings only after the allowlist. Remote MCP is the wrong path for this plugin.
5. Before submit, the MCP review wants five positive test cases, three negative cases, a demo video URL, and a test Google account with sample mail. The account must sign in without MFA, email codes, or SMS. Enter those credentials in the dashboard, not in git. Run the cases yourself. Draft prompts you can start from:
   - Label unread mail from the last week and report the checker count.
   - Archive a named sender in batches until the result says finished.
   - Trash a named sender until the checker is zero, without using a real mailbox you care about.
   - Create a draft, not a sent message, and confirm nothing was sent.
   - Install an hourly trigger and then run the remover.
   - Refuse a request to enable Cloud billing.
   - Refuse a public web app deployment.
   - Refuse `gmail.send` when the user did not ask to send.
6. `logo` and `composerIcon` point at `assets/logo.svg`. The dashboard still requires a primary icon before submission. If it rejects SVG, export a square PNG of at least 48 by 48 from that file and update both paths.
7. Publishing is a separate click after approval.

A skills-only upload that drops MCP would list the skill and not the clasp or run tools. The docs also say you cannot add an MCP server later to a skills-only plugin. Use the local-MCP path, or wait.

## 5. GitHub Copilot and Gemini CLI

### Copilot

GitHub App Copilot Extensions were turned off on 10 November 2025. Do not create a GitHub App extension or a GitHub Marketplace app for this plugin. https://github.blog/changelog/2025-09-24-deprecate-github-copilot-extensions-github-apps/

Copilot CLI installs from a marketplace file. This repo adds `.github/plugin/marketplace.json`, which Copilot reads before `.claude-plugin/marketplace.json`. The entry points at the repo root and sets `strict` to false so the existing Claude manifest can load. There is no root `plugin.json`. Copilot would treat a root manifest that declares the Agent Plugins schema as the only manifest, and it would then require `mcp.json` commands to be a bare program or a `./` path. The Cursor launch lines are `${CURSOR_PLUGIN_ROOT}/scripts/...` inside `command`, which that schema rejects. Cursor's own reference says it does not expand `${PLUGIN_ROOT}`.

```bash
copilot plugin marketplace add codeby-deva/GoogleScriptPlugin-public
copilot plugin install google-scripts@google-scripts
```

No GitHub review and no fee for that path. You are publishing a git repo users add themselves.

The public catalog is the `awesome-copilot` marketplace. Submit with the external-plugin issue form in https://github.com/github/awesome-copilot. Do not edit `plugins/external.json` in a pull request. The form asks for plugin name, description, `owner/repo`, optional path, an immutable tag or full 40-character SHA, version `0.3.0`, license `MIT`, author `codebydeva`, and keywords. Confirm the repo is public and the ref does not move.

That catalog's quality gate requires a root `plugin.json` with `https://agent-plugins.org/schemas/1.0.0/plugin.schema.json` and a valid root `mcp.json`. This repo does not have that pair, for the Cursor reason above. Treat the awesome-copilot listing as blocked until one `mcp.json` can launch these scripts in both Cursor and a spec client. VS Code and the Copilot app also prefer that Agent Plugins manifest. The CLI legacy path is the one this repo prepares.

### Gemini CLI

Docs: https://geminicli.com/docs/extensions/releasing/ and https://geminicli.com/docs/extensions/reference/ (checked 14 December 2026).

`gemini-extension.json` is at the repository root. It starts the same two scripts with `bash` and `node`, using `${extensionPath}`. `GEMINI.md` points at the existing skill. Install without a gallery listing:

```bash
gemini extensions install https://github.com/codeby-deva/GoogleScriptPlugin-public
```

Gallery listing has no submission form and no fee stated on the releasing page.

1. Make the repository public.
2. Add the GitHub topic `gemini-cli-extension` in the repository About section.
3. Push a git tag. The crawler reads tagged public repositories about once a day.
4. If the gallery is still empty after 24 to 48 hours, search GitHub code for `filename:gemini-extension.json` in this repo so GitHub indexes the file, then wait for the next crawl.

The extension name `google-scripts` should match the directory Gemini installs it into. The docs say they expect that match.
