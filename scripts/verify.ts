import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  readFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join, dirname } from "node:path";
import { version } from "../package.json";
import { checkModel } from "../src/model-check";
import { client, paths, testProvider } from "../src/opencode";
import { write, type Profile } from "../src/state";
import { fallback } from "@opencode/client/service";

const windows = process.platform === "win32";
const target = `${windows ? "windows" : "linux"}-${process.arch}`;
const opencode = windows ? ["cmd.exe", "/d", "/c", "opencode"] : ["opencode"];
assert.equal(
  process.argv[2],
  target,
  "Runner architecture does not match the artifact",
);
if (process.env.GITHUB_REF_TYPE === "tag")
  assert.equal(
    process.env.GITHUB_REF_NAME,
    `v${version}`,
    "Release tag must match package.json",
  );
const asset = "xcsync.js";
const bytes = readFileSync(resolve("dist", asset));
const installer = resolve("scripts", windows ? "install.ps1" : "install.sh");
if (!process.argv[3]) {
  const sandbox = mkdtempSync(join(tmpdir(), "xcsync-check-"));
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      ([name]) => !name.startsWith("OPENCODE_"),
    ),
  );
  Object.assign(env, {
    HOME: sandbox,
    USERPROFILE: sandbox,
    LOCALAPPDATA: sandbox,
    APPDATA: sandbox,
    XDG_CONFIG_HOME: join(sandbox, "config"),
    XDG_STATE_HOME: join(sandbox, "state"),
    XDG_CACHE_HOME: join(sandbox, "cache"),
    XDG_DATA_HOME: join(sandbox, "data"),
    OPENCODE_DISABLE_MODELS_FETCH: "1",
  });
  const result = Bun.spawnSync(
    [process.execPath, import.meta.path, target, sandbox],
    { env, stdout: "inherit", stderr: "inherit" },
  );
  rmSync(sandbox, { recursive: true, force: true, maxRetries: 5 });
  process.exit(result.exitCode ?? 1);
}
const home = process.argv[3];
assert.equal(process.env.HOME, home);
assert.equal(process.env.LOCALAPPDATA, home);
const installed = windows
  ? join(home, "Programs", "xcsync", "xcsync.cmd")
  : join(home, ".local", "bin", "xcsync");
const installedFiles = windows
  ? [
      installed,
      join(dirname(installed), "xcsync.js"),
      installed + ".sha256",
      join(dirname(installed), "xcsync.js.sha256"),
    ]
  : [installed, installed + ".js", installed + ".sha256"];
const cli = windows ? ["cmd.exe", "/d", "/c", installed] : [installed];
const config = join(home, "config");
const state = join(home, "state");
process.chdir(home);
assert.equal(fallback(), join(state, "opencode", "service.json"));
let ids = ["first", "org/hidden"];
let offline = false;
let payload = Buffer.from("old version");
let requests = 0;
const generations: string[] = [];
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(r) {
    const path = new URL(r.url).pathname;
    if (path === "/" + asset) return new Response(payload);
    if (path === "/SHA256SUMS")
      return new Response(`${Bun.SHA256.hash(payload, "hex")}  ${asset}\n`);
    if (r.headers.get("authorization") !== "Bearer mock-key")
      return new Response("", { status: 401 });
    if (path === "/v1/chat/completions" && r.method === "POST") {
      const { model, stream } = (await r.json()) as {
        model: string;
        stream: boolean;
      };
      generations.push(model);
      if (!stream) return new Response("", { status: 400 });
      const chunk = {
        choices: [
          { index: 0, delta: { content: "Hello!" }, finish_reason: "stop" },
        ],
      };
      return new Response(
        `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`,
        {
          headers: { "Content-Type": "text/event-stream" },
        },
      );
    }
    if (path !== "/v1/models") return new Response("", { status: 404 });
    requests++;
    return offline
      ? new Response("", { status: 503 })
      : Response.json({ data: ids.map((id) => ({ id })) });
  },
});
async function run(cmd: string[], exit = 0) {
  const proc = Bun.spawn(cmd, {
    env: { ...process.env },
    stdout: "pipe",
    stderr: "inherit",
  });
  const output = await new Response(proc.stdout).text();
  assert.equal(await proc.exited, exit, cmd.join(" "));
  return output.trim();
}
const quotePowerShell = (value: string) => `'${value.replaceAll("'", "''")}'`;
async function powershell(script: string) {
  return run([
    "pwsh",
    "-NoProfile",
    "-NonInteractive",
    "-EncodedCommand",
    Buffer.from(script, "utf16le").toString("base64"),
  ]);
}
let started = false;
let originalUserPath: string | undefined;
try {
  // Point a temporary copy of the installer at the release fixture.
  const script = join(home, windows ? "install.ps1" : "install.sh");
  writeFileSync(
    script,
    readFileSync(installer, "utf8").replace(
      "https://github.com/bobandcomputers/xcsync/releases/latest/download",
      server.url.origin,
    ),
  );
  const install = windows
    ? ["pwsh", "-NoProfile", "-File", script, "-SessionOnly"]
    : ["sh", script];
  await run(install);
  assert.equal(
    readFileSync(join(installed, "..", asset), "utf8"),
    "old version",
  );
  payload = bytes;
  await run(install);
  assert.equal(await run([...cli, "--version"]), `xcsync ${version}`);
  const { root, entry } = paths();
  assert.equal(root, join(config, "opencode", "xcsync"));
  mkdirSync(root, { recursive: true });
  const reservation = Bun.listen({
    hostname: "127.0.0.1",
    port: 0,
    socket: { data() {} },
  });
  const servicePort = reservation.port;
  reservation.stop(true);
  await run([...opencode, "service", "set", "port", String(servicePort)]);
  let c = await client();
  started = true;
  const base = server.url.origin + "/v1";
  const account = await c.credential.create({
    integrationID: "xcsync-ci",
    value: { type: "key", key: "mock-key", metadata: { base } },
    activate: true,
  });
  const profile: Profile = {
    name: "ci",
    base,
    credential: account.id,
    protocol: "chat",
    minutes: 0,
    picks: ["first", "org/second"],
  };
  write(join(root, "profiles.json"), JSON.stringify([profile]));
  async function checkModels(expected: string[]) {
    const deadline = Date.now() + 30000;
    for (;;) {
      const models = (await c.model.list()).data
        .filter((m) => m.providerID === "xcsync-ci")
        .map((m) => m.id)
        .sort();
      if (models.join() === expected.join() || Date.now() > deadline) {
        assert.deepEqual(models, expected);
        return;
      }
      await Bun.sleep(500);
    }
  }
  await run([...opencode, "service", "stop"]);
  await run([...cli, "sync"]);
  c = await client();
  await checkModels(["first"]);
  assert.deepEqual(generations, []);
  const providerID = await testProvider(c.provider, profile, root);
  const result = await checkModel(c, providerID, "org/hidden");
  assert.equal(result.status, "replied", JSON.stringify(result));
  assert.equal(result.message, "Hello!");
  assert.deepEqual((await c.session.list()).data, []);
  await checkModels(["first"]);
  ids = ["org/second"];
  await run([...cli, "sync"]);
  await checkModels(ids);
  offline = true;
  await run([...cli, "sync"], 1);
  assert.match(await run([...cli, "status"]), /503/);
  await checkModels(ids);
  assert.equal(requests, 3);
  assert.deepEqual(generations, ["org/hidden"]);
  if (windows) {
    originalUserPath = await powershell(
      "[Environment]::GetEnvironmentVariable('Path','User')",
    );
    const pathEntries = originalUserPath
      .split(";")
      .filter((item) => item.trim());
    if (
      !pathEntries.some(
        (item) =>
          item.replace(/[\\/]+$/, "").toLowerCase() ===
          dirname(installed).toLowerCase(),
      )
    )
      pathEntries.push(dirname(installed));
    await powershell(
      `[Environment]::SetEnvironmentVariable('Path', ${quotePowerShell(pathEntries.join(";"))}, 'User')`,
    );
  }
  await run([...cli, "uninstall"], 1);
  assert.equal(existsSync(root), true);
  assert.equal(existsSync(entry), true);
  assert.equal(
    (await c.credential.list()).some(
      (item) => item.integrationID === "xcsync-ci",
    ),
    true,
  );
  await run([...cli, "uninstall", "--yes"]);
  await checkModels([]);
  const cleanupDeadline = Date.now() + 10000;
  let remainingPathEntries = "0";
  do {
    if (windows)
      remainingPathEntries = await powershell(
        `$dir = ${quotePowerShell(dirname(installed))}; $path = [Environment]::GetEnvironmentVariable('Path','User'); $found = @($path -split ';' | Where-Object { $_.Trim().TrimEnd([char]92) -ieq $dir.TrimEnd([char]92) }); Write-Output $found.Count`,
      );
    if (!installedFiles.some(existsSync) && remainingPathEntries === "0") break;
    await Bun.sleep(100);
  } while (Date.now() < cleanupDeadline);
  assert.equal(installedFiles.some(existsSync), false);
  assert.equal(existsSync(entry), false);
  assert.equal(existsSync(root), false);
  assert.equal(
    (await c.credential.list()).some((item) =>
      item.integrationID.startsWith("xcsync-"),
    ),
    false,
  );
  assert.equal(remainingPathEntries, "0");
  console.log(
    `${target} ${version} passed install, update, sync, model reply, outage and uninstall checks`,
  );
} finally {
  server.stop(true);
  if (started) await run([...opencode, "service", "stop"]);
  if (windows && originalUserPath !== undefined)
    await powershell(
      `[Environment]::SetEnvironmentVariable('Path', ${quotePowerShell(originalUserPath)}, 'User')`,
    );
}
