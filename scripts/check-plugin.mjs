import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const root = path.resolve(import.meta.dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const json = (file) => JSON.parse(read(file));
const REPO = "https://github.com/codeby-deva/GoogleScriptPlugin";

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function checkRelative(value, label) {
  check(typeof value === "string" && !path.isAbsolute(value) && !value.split("/").includes(".."), `${label} must be a relative path inside the plugin`);
  check(fs.existsSync(path.join(root, value)), `${label} points at a missing path: ${value}`);
}

function checkManifests() {
  const cursor = json(".cursor-plugin/plugin.json");
  const claude = json(".claude-plugin/plugin.json");
  const codex = json(".codex-plugin/plugin.json");
  for (const [label, manifest] of [["cursor", cursor], ["claude", claude], ["codex", codex]]) {
    check(manifest.name === "google-scripts", `${label} manifest name`);
    check(manifest.version === cursor.version, `${label} version differs from the cursor manifest`);
    check(manifest.description === cursor.description, `${label} description differs from the cursor manifest`);
    check(manifest.license === "MIT", `${label} license`);
    check(manifest.author?.name, `${label} author`);
    check(manifest.homepage === REPO && manifest.repository === REPO, `${label} homepage and repository`);
    checkRelative(manifest.skills, `${label} skills`);
    checkRelative(manifest.mcpServers, `${label} mcpServers`);
  }
  check(/^\d+\.\d+\.\d+$/.test(cursor.version), "version must be semver");
  check(cursor.description.includes("Gmail"), "description names Gmail");
  checkRelative(cursor.logo, "cursor logo");
  checkRelative(cursor.rules, "cursor rules");
  checkRelative(codex.interface.logo, "codex logo");
  check(cursor.mcpServers === "./mcp.json", "cursor reads mcp.json");
  check(claude.mcpServers === "./.mcp.json" && codex.mcpServers === "./.mcp.json", "claude and codex read .mcp.json");

  const claudeMarket = json(".claude-plugin/marketplace.json");
  check(claudeMarket.plugins?.[0]?.name === "google-scripts" && claudeMarket.plugins[0].source === "./", "claude marketplace entry");
  check(claudeMarket.version === cursor.version && claudeMarket.plugins[0].version === cursor.version, "claude marketplace version");
  check(claudeMarket.plugins[0].homepage === REPO && claudeMarket.plugins[0].license === "MIT", "claude marketplace listing fields");
  const codexMarket = json(".agents/plugins/marketplace.json");
  check(codexMarket.plugins?.[0]?.name === "google-scripts" && codexMarket.plugins[0].source?.path === "./", "codex marketplace entry");
  check(fs.existsSync(path.join(root, "LICENSE")), "LICENSE file");
  check(read("scripts/run-mcp.mjs").includes(`version: "${cursor.version}"`), "run server version matches the manifest");

  const privacy = `${REPO}/blob/plugintesting/PRIVACY.md`;
  const licenseUrl = `${REPO}/blob/plugintesting/LICENSE`;
  const issues = `${REPO}/issues`;
  const ui = codex.interface;
  check(ui.websiteURL === REPO && ui.supportURL === issues, "codex listing URLs");
  check(ui.privacyPolicyURL === privacy && ui.termsOfServiceURL === licenseUrl, "codex privacy and terms URLs");
  check(ui.brandColor === "#146C43", "codex brand color");

  const copilot = json(".github/plugin/marketplace.json");
  check(copilot.name === "google-scripts" && copilot.plugins?.[0]?.source === ".", "copilot marketplace entry");
  check(copilot.plugins[0].strict === false && copilot.plugins[0].version === cursor.version, "copilot legacy plugin entry");
  check(!fs.existsSync(path.join(root, "plugin.json")), "no root plugin.json, so Cursor keeps .cursor-plugin");

  const gemini = json("gemini-extension.json");
  check(gemini.name === "google-scripts" && gemini.version === cursor.version, "gemini manifest");
  check(gemini.description === cursor.description && gemini.contextFileName === "GEMINI.md", "gemini description and context");
  check(gemini.mcpServers.clasp.command === "bash" && gemini.mcpServers.clasp.args[0] === "${extensionPath}/scripts/clasp-mcp.sh", "gemini clasp command");
  check(gemini.mcpServers.run.command === "node" && gemini.mcpServers.run.args[0] === "${extensionPath}/scripts/run-mcp.mjs", "gemini run command");
  check(gemini.mcpServers.clasp.cwd === "${extensionPath}" && gemini.mcpServers.run.cwd === "${extensionPath}", "gemini cwd");
}

function checkMcp() {
  const cursor = json("mcp.json").mcpServers;
  const portable = json(".mcp.json").mcpServers;
  check(JSON.stringify(Object.keys(cursor)) === JSON.stringify(["clasp", "run"]), "mcp.json servers");
  check(JSON.stringify(Object.keys(portable)) === JSON.stringify(["clasp", "run"]), ".mcp.json servers");
  for (const name of ["clasp", "run"]) {
    const script = `scripts/${name}-mcp.sh`;
    check(cursor[name].command === `\${CURSOR_PLUGIN_ROOT}/${script}`, `mcp.json ${name} command`);
    check(portable[name].command === `\${CLAUDE_PLUGIN_ROOT}/${script}`, `.mcp.json ${name} command`);
    check(portable[name].type === "stdio", `.mcp.json ${name} type`);
    check((fs.statSync(path.join(root, script)).mode & 0o111) !== 0, `${script} is executable`);
  }
  check(read("scripts/clasp-mcp.sh").includes("@google/clasp@3.4.1 mcp"), "clasp server is pinned");
}

function checkContent() {
  const skill = read("skills/google-scripts/SKILL.md");
  check(/^---\nname: google-scripts\ndescription: >-\n/.test(skill), "skill frontmatter");
  for (const needle of ["run_function", "https://script.google.com/home/usersettings", "Do not enable Cloud billing", "doGet"]) {
    check(skill.includes(needle), `skill mentions ${needle}`);
  }
  for (const file of ["skills/google-scripts/SKILL.md", "README.md", "examples/gmail-labeler/Code.js"]) {
    const text = read(file);
    check(!/@gmail\.com|noreply-apps-scripts-notifications/.test(text), `${file} has a private mailbox detail`);
    check(!/ANYONE_ANONYMOUS|run_web_app/.test(text), `${file} still describes the public web app`);
  }
  const example = json("examples/gmail-labeler/appsscript.json");
  const code = read("examples/gmail-labeler/Code.js");
  check(example.runtimeVersion === "V8", "example runtime");
  check(example.oauthScopes?.join(" ") === "https://www.googleapis.com/auth/gmail.modify", "example scope");
  check(code.includes("function labelInbox") && code.includes("function countUnlabeled"), "example job and checker");
  check(!/doGet|sendEmail/.test(code), "example has no doGet or sendEmail");
  const ignore = read(".gitignore");
  const ignoreLines = new Set(ignore.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#")));
  for (const name of [".clasp.json", ".clasprc.json", "client_secret.json", "client_secret*.json", "creds.json", "credentials.json", "service-account.json", "token.json", ".env", "*.pem", "*.log"]) {
    check(ignoreLines.has(name), `gitignore keeps ${name} out`);
  }
  const claspExample = json("examples/gmail-labeler/.clasp.json.example");
  check(claspExample.scriptId === "YOUR_SCRIPT_ID" && claspExample.rootDir === "", "clasp example is a placeholder");
  const clasprcExample = json("examples/clasprc.json.example");
  check(clasprcExample.tokens?.default?.client_id === "YOUR_CLIENT_ID", "clasprc example is a placeholder");
  check(clasprcExample.tokens.default.client_secret === "YOUR_CLIENT_SECRET", "clasprc example has no real secret");
  for (const file of ["PRIVACY.md", "SECURITY.md", "docs/MARKETPLACES.md", "CHANGELOG.md"]) {
    check(fs.existsSync(path.join(root, file)), `${file} exists`);
  }
  const privacy = read("PRIVACY.md");
  check(privacy.includes("https://www.googleapis.com/auth/gmail.modify"), "privacy names the default scope");
  check(privacy.includes("gmail.send") && privacy.includes("script.scriptapp"), "privacy names optional scopes");
  check(privacy.includes("does not send mailbox contents"), "privacy says mail is not sent to the author");
  const security = read("SECURITY.md");
  check(security.includes("MYSELF") && security.includes("@google/clasp@3.4.1"), "security notes the private web app and the pin");
  check(read("docs/MARKETPLACES.md").includes("https://cursor.com/marketplace/publish"), "submission doc names the Cursor form");
  check(read("GEMINI.md").includes("skills/google-scripts/SKILL.md"), "gemini context points at the skill");
  checkNoSecrets();
}

function checkNoSecrets() {
  const bad = /BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY|AIza[0-9A-Za-z_-]{20,}|sk-(?:live|proj)-[A-Za-z0-9]{10,}/;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === ".git" || entry.name === "node_modules") continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        const text = fs.readFileSync(full);
        if (text.includes(0)) continue;
        check(!bad.test(text.toString("utf8")), `possible secret in ${path.relative(root, full)}`);
      }
    }
  };
  walk(root);
}

function fakeGoogle() {
  const seen = [];
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    seen.push({ path: url.pathname, auth: req.headers.authorization ?? "", query: Object.fromEntries(url.searchParams) });
    if (url.pathname === "/token") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ access_token: "fresh-token", expires_in: 3600 }));
      return;
    }
    const deployments = /^\/v1\/projects\/([^/]+)\/deployments$/.exec(url.pathname);
    if (deployments) {
      if (deployments[1] === "api-off") {
        res.writeHead(403, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: { message: "User has not enabled the Apps Script API." } }));
        return;
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ deployments: [
        { deploymentId: "versioned", deploymentConfig: { versionNumber: 3 } },
        { deploymentId: `head-${deployments[1]}`, deploymentConfig: {} },
      ] }));
      return;
    }
    if (url.pathname === "/macros/s/head-consent/dev") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html><head><title>Authorization needed</title></head></html>");
      return;
    }
    if (url.pathname.startsWith("/macros/s/head-") && url.pathname.endsWith("/dev")) {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, result: { fn: url.searchParams.get("fn"), args: JSON.parse(url.searchParams.get("args")) }, logs: "INFO: ran\n" }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, seen, base: `http://127.0.0.1:${server.address().port}` })));
}

function project(temp, scriptId, files) {
  const dir = path.join(temp, scriptId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, ".clasp.json"), JSON.stringify({ scriptId, rootDir: "" }));
  fs.writeFileSync(path.join(dir, "appsscript.json"), JSON.stringify({ runtimeVersion: "V8" }));
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return dir;
}

async function callRun(env, args) {
  const child = spawn(process.execPath, [path.join(root, "scripts/run-mcp.mjs")], {
    cwd: path.dirname(args.projectDir),
    env: { ...process.env, ...env },
    stdio: ["pipe", "pipe", "inherit"],
  });
  const waiting = new Map();
  readline.createInterface({ input: child.stdout }).on("line", (line) => {
    const message = JSON.parse(line);
    waiting.get(message.id)?.(message);
  });
  const call = (id, method, params) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`run server did not answer ${method}`)), 10_000);
    waiting.set(id, (message) => { clearTimeout(timer); resolve(message); });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n");
  });
  try {
    await call(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "check", version: "0" } });
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) + "\n");
    const listed = await call(2, "tools/list", {});
    check(listed.result.tools.map((t) => t.name).join() === "run_function", "run server lists run_function");
    const called = await call(3, "tools/call", { name: "run_function", arguments: args });
    return { text: called.result.content[0].text, isError: called.result.isError };
  } finally {
    child.kill();
  }
}

async function checkRunServer() {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "google-scripts-check-"));
  const google = await fakeGoogle();
  try {
    const pushLog = path.join(temp, "pushes.log");
    const fakeClasp = path.join(temp, "clasp.sh");
    fs.writeFileSync(fakeClasp, `#!/bin/sh\necho "$PWD $*" >> "${pushLog}"\necho "Pushed 2 files."\n`, { mode: 0o755 });
    const clasprc = path.join(temp, "clasprc.json");
    fs.writeFileSync(clasprc, JSON.stringify({ tokens: { default: {
      access_token: "stale-token", expiry_date: Date.now() - 1000,
      refresh_token: "refresh", client_id: "client", client_secret: "secret",
    } } }));
    const env = {
      CLASP_BIN: fakeClasp,
      GOOGLE_SCRIPTS_CLASPRC: clasprc,
      GOOGLE_SCRIPTS_SCRIPT_API: google.base,
      GOOGLE_SCRIPTS_MACROS: google.base,
      GOOGLE_SCRIPTS_TOKEN_URL: `${google.base}/token`,
    };

    const okDir = project(temp, "ok", { "Code.js": "function labelInbox() { return 1; }\n" });
    const ok = await callRun(env, { projectDir: okDir, functionName: "labelInbox", args: ["a", 2] });
    check(!ok.isError, `successful run is not an error: ${ok.text}`);
    check(ok.text === 'Result: {"fn":"labelInbox","args":["a",2]}\nLogs:\nINFO: ran', `successful run text: ${ok.text}`);
    const devCall = google.seen.find((s) => s.path === "/macros/s/head-ok/dev");
    check(devCall?.auth === "Bearer fresh-token", "run uses the refreshed clasp token on the HEAD /dev URL");
    check(fs.readFileSync(pushLog, "utf8").includes(`${okDir} push --force`), "run pushes the project first");
    check(fs.readFileSync(path.join(okDir, "_googleScriptsRunner.js"), "utf8").includes("function doGet(e)"), "run installs the runner");
    const manifest = JSON.parse(fs.readFileSync(path.join(okDir, "appsscript.json"), "utf8"));
    check(manifest.webapp.access === "MYSELF" && manifest.webapp.executeAs === "USER_DEPLOYING", "run keeps the web app private");

    const consentDir = project(temp, "consent", { "Code.js": "function job() {}\n" });
    const consent = await callRun(env, { projectDir: consentDir, functionName: "job" });
    check(consent.isError && consent.text.includes(`${google.base}/macros/s/head-consent/dev`) && consent.text.includes("approve"), `consent text: ${consent.text}`);
    check(consent.text.includes("does not turn on billing"), "consent text says approval is free");

    const offDir = project(temp, "api-off", { "Code.js": "function job() {}\n" });
    const off = await callRun(env, { projectDir: offDir, functionName: "job" });
    check(off.isError && off.text.includes("https://script.google.com/home/usersettings") && off.text.includes("Do not enable Cloud billing"), `api off text: ${off.text}`);

    const doGetDir = project(temp, "has-doget", { "Code.js": "function doGet() {}\n" });
    const conflict = await callRun(env, { projectDir: doGetDir, functionName: "job" });
    check(conflict.isError && conflict.text.includes("already defines doGet"), `doGet conflict text: ${conflict.text}`);

    const hidden = await callRun(env, { projectDir: okDir, functionName: "helper_" });
    check(hidden.isError && hidden.text.includes("does not end in _"), `private function text: ${hidden.text}`);
  } finally {
    google.server.close();
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

function checkClaudeValidator() {
  const found = spawnSync("claude", ["--version"], { encoding: "utf8" });
  if (found.status !== 0) {
    console.log("claude validate skipped, claude CLI not found");
    return;
  }
  const ran = spawnSync("claude", ["plugin", "validate", "--strict", root], { encoding: "utf8" });
  check(ran.status === 0, `claude plugin validate --strict failed:\n${ran.stdout}${ran.stderr}`);
  console.log("claude validate ok");
}

checkManifests();
console.log("manifests ok");
checkMcp();
console.log("mcp ok");
checkContent();
console.log("content ok");
await checkRunServer();
console.log("run ok");
checkClaudeValidator();
