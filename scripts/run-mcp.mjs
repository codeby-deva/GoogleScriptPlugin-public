import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";

const API_SETTINGS_URL = "https://script.google.com/home/usersettings";
const SCRIPT_API = process.env.GOOGLE_SCRIPTS_SCRIPT_API || "https://script.googleapis.com";
const MACROS = process.env.GOOGLE_SCRIPTS_MACROS || "https://script.google.com";
const TOKEN_URL = process.env.GOOGLE_SCRIPTS_TOKEN_URL || "https://oauth2.googleapis.com/token";
const CLASPRC = process.env.GOOGLE_SCRIPTS_CLASPRC || path.join(os.homedir(), ".clasprc.json");
const RUN_TIMEOUT_MS = 7 * 60 * 1000;
export const RUNNER_FILE = "_googleScriptsRunner.js";

export const RUNNER_SOURCE = `function doGet(e) {
  const params = (e && e.parameter) || {};
  const name = String(params.fn || '');
  let body;
  try {
    const args = params.args ? JSON.parse(params.args) : [];
    const target = globalThis[name];
    if (!/^[A-Za-z_$][\\w$]*$/.test(name) || name.endsWith('_') || typeof target !== 'function') {
      throw new Error('Function not found: ' + name);
    }
    const value = target.apply(null, Array.isArray(args) ? args : [args]);
    body = { ok: true, result: value === undefined ? null : value, logs: Logger.getLog() };
  } catch (error) {
    body = { ok: false, error: String((error && error.stack) || error), logs: Logger.getLog() };
  }
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
`;

const tool = {
  name: "run_function",
  description:
    "Pushes a local clasp project and runs one top-level Apps Script function as the script owner, then returns its return value and Logger output. " +
    "It calls the script's private /dev web app URL with the clasp login, so it needs no public deployment, no Cloud project, and no billing. " +
    "It adds " + RUNNER_FILE + " to the project and fails if the project already defines doGet. Function names ending in _ are private and cannot run. " +
    "Runs stop after 6 minutes. Write functions that do a bounded batch and return what is left, then call run_function again until the result says the work is done. " +
    "After the run, check the result yourself, for example with a Gmail search or a read-only checker function. Do not ask the user to click Run.",
  inputSchema: {
    type: "object",
    properties: {
      projectDir: { type: "string", description: "Local directory that contains .clasp.json." },
      functionName: { type: "string", description: "Top-level Apps Script function to run." },
      args: { type: "array", description: "JSON arguments passed to the function.", items: {} },
    },
    required: ["projectDir", "functionName"],
    additionalProperties: false,
  },
};

function send(message) {
  process.stdout.write(JSON.stringify(message) + "\n");
}

function reply(id, text, isError) {
  send({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text }], isError } });
}

class UserFacingError extends Error {}

function fail(text) {
  throw new UserFacingError(text);
}

const API_OFF_TEXT =
  "The Apps Script API is off for this Google account. Ask the user to turn it on at " +
  API_SETTINGS_URL +
  ". That switch does not cost money. Do not enable Cloud billing.";

function insideAllowedBase(dir) {
  return [os.homedir(), process.cwd()]
    .map((base) => fs.realpathSync(base))
    .some((base) => dir === base || dir.startsWith(base + path.sep));
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function loadProject(projectDir) {
  if (typeof projectDir !== "string" || projectDir.length === 0) fail("projectDir is required.");
  if (!fs.existsSync(projectDir)) fail("projectDir does not exist: " + projectDir);
  const dir = fs.realpathSync(projectDir);
  if (!insideAllowedBase(dir)) fail("projectDir must be inside the home directory or the current working directory.");
  const claspFile = path.join(dir, ".clasp.json");
  if (!fs.existsSync(claspFile)) fail("No .clasp.json in " + dir + ". Create or clone the project with clasp first.");
  const clasp = readJson(claspFile);
  if (typeof clasp.scriptId !== "string" || clasp.scriptId.length === 0) fail(".clasp.json has no scriptId.");
  const rootDir = path.resolve(dir, clasp.rootDir || "");
  if (rootDir !== dir && !rootDir.startsWith(dir + path.sep)) fail("rootDir in .clasp.json must stay inside the project.");
  return { dir, rootDir, scriptId: clasp.scriptId };
}

function sourceFiles(rootDir) {
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|gs)$/.test(entry.name)) found.push(full);
    }
  };
  walk(rootDir);
  return found;
}

function installRunner({ rootDir }) {
  const runnerPath = path.join(rootDir, RUNNER_FILE);
  for (const file of sourceFiles(rootDir)) {
    if (file === runnerPath) continue;
    if (/function\s+doGet\s*\(/.test(fs.readFileSync(file, "utf8"))) {
      fail(path.relative(rootDir, file) + " already defines doGet. run_function needs doGet for its runner. Rename that function or remove it.");
    }
  }
  if (!fs.existsSync(runnerPath) || fs.readFileSync(runnerPath, "utf8") !== RUNNER_SOURCE) {
    fs.writeFileSync(runnerPath, RUNNER_SOURCE);
  }
  const manifestPath = path.join(rootDir, "appsscript.json");
  if (!fs.existsSync(manifestPath)) fail("No appsscript.json in " + rootDir + ".");
  const manifest = readJson(manifestPath);
  const webapp = { access: "MYSELF", executeAs: "USER_DEPLOYING" };
  if (JSON.stringify(manifest.webapp) !== JSON.stringify(webapp)) {
    manifest.webapp = webapp;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
  }
}

function runClasp(dir, args) {
  const bin = process.env.CLASP_BIN;
  const command = bin || "npx";
  const fullArgs = bin ? args : ["-y", "@google/clasp@3.4.1", ...args];
  return new Promise((resolve) => {
    const child = spawn(command, fullArgs, { cwd: dir, env: process.env, stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (out += chunk));
    child.on("error", (error) => resolve({ code: 1, out: out + error.message }));
    child.on("close", (code) => resolve({ code: code ?? 1, out }));
  });
}

async function push(project) {
  const pushed = await runClasp(project.dir, ["push", "--force"]);
  if (/has not enabled the Apps Script API/i.test(pushed.out)) fail(API_OFF_TEXT);
  if (pushed.code !== 0) fail("clasp push failed.\n" + pushed.out.trim());
}

async function accessToken() {
  if (!fs.existsSync(CLASPRC)) fail("No clasp login found. Ask the user to run `npx @google/clasp login` once.");
  const saved = readJson(CLASPRC);
  const token = saved.tokens?.default ?? saved.token;
  if (!token?.access_token) fail("The clasp login has no token. Ask the user to run `npx @google/clasp login` again.");
  if (token.expiry_date && token.expiry_date > Date.now() + 60_000) return token.access_token;
  if (!token.refresh_token || !token.client_id) return token.access_token;
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: token.refresh_token,
      client_id: token.client_id,
      client_secret: token.client_secret ?? "",
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) fail("Refreshing the clasp login failed. Ask the user to run `npx @google/clasp login` again.");
  return body.access_token;
}

async function headDeploymentId(scriptId, token) {
  const res = await fetch(`${SCRIPT_API}/v1/projects/${encodeURIComponent(scriptId)}/deployments`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (/has not enabled the Apps Script API|has not been used|is disabled/i.test(body?.error?.message ?? "")) fail(API_OFF_TEXT);
  if (!res.ok) fail(`Listing deployments failed with HTTP ${res.status}: ${body?.error?.message ?? "no message"}`);
  const head = (body.deployments ?? []).find((d) => !d.deploymentConfig?.versionNumber);
  if (!head?.deploymentId) fail("The project has no HEAD deployment. Push the project with clasp and try again.");
  return head.deploymentId;
}

function describeHtml(html, devUrl) {
  const title = (/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? "").trim();
  if (/authorization needed|authorization required/i.test(title)) {
    return (
      "The script owner has not approved this script's scopes yet. Open " +
      devUrl +
      " in a browser signed in to the Google account that owns the script, approve the access screen once, then call run_function again. " +
      "That approval is free and does not turn on billing."
    );
  }
  if (/accounts\.google\.com/.test(html)) {
    return "Google asked for a sign-in instead of running the script. The clasp login must be the script owner or an editor. Ask the user to run `npx @google/clasp login` with that account.";
  }
  return "The script did not return JSON. Page title: " + (title || "none") + ".";
}

async function runRemote(project, token, functionName, args) {
  const deploymentId = await headDeploymentId(project.scriptId, token);
  const devUrl = `${MACROS}/macros/s/${deploymentId}/dev`;
  const url = `${devUrl}?fn=${encodeURIComponent(functionName)}&args=${encodeURIComponent(JSON.stringify(args))}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(RUN_TIMEOUT_MS),
  });
  const text = await res.text();
  if (!/json/i.test(res.headers.get("content-type") ?? "")) fail(describeHtml(text, devUrl));
  const body = JSON.parse(text);
  const logs = String(body.logs ?? "").trim();
  const report = [
    body.ok ? "Result: " + JSON.stringify(body.result) : "Error: " + body.error,
    logs ? "Logs:\n" + logs : "Logs: none",
  ].join("\n");
  return { report, ok: Boolean(body.ok) };
}

export async function runFunction({ projectDir, functionName, args }) {
  if (typeof functionName !== "string" || !/^[A-Za-z_$][\w$]*$/.test(functionName) || functionName.endsWith("_")) {
    fail("functionName must be a top-level Apps Script function name that does not end in _.");
  }
  if (args !== undefined && !Array.isArray(args)) fail("args must be a JSON array.");
  const project = loadProject(projectDir);
  installRunner(project);
  await push(project);
  const token = await accessToken();
  return runRemote(project, token, functionName, args ?? []);
}

async function handle(message) {
  if (message.id === undefined) return;
  if (message.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: message.params?.protocolVersion ?? "2025-06-18",
        capabilities: { tools: {} },
        serverInfo: { name: "google-scripts-run", version: "0.3.0" },
      },
    });
  } else if (message.method === "tools/list") {
    send({ jsonrpc: "2.0", id: message.id, result: { tools: [tool] } });
  } else if (message.method === "tools/call" && message.params?.name === tool.name) {
    try {
      const { report, ok } = await runFunction(message.params.arguments ?? {});
      reply(message.id, report, !ok);
    } catch (error) {
      reply(message.id, error instanceof UserFacingError ? error.message : String(error?.stack ?? error), true);
    }
  } else if (message.method === "ping") {
    send({ jsonrpc: "2.0", id: message.id, result: {} });
  } else {
    send({ jsonrpc: "2.0", id: message.id, error: { code: -32601, message: "Method not found" } });
  }
}

readline.createInterface({ input: process.stdin }).on("line", (line) => {
  if (!line.trim()) return;
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    return;
  }
  handle(message).catch((error) => process.stderr.write(String(error?.stack ?? error) + "\n"));
});
