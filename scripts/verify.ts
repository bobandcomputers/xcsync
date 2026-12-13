import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { version } from "../package.json";
import { client, paths } from "../src/opencode";
import { write } from "../src/state";
import { fallback } from "@opencode/client/service";

const windows = process.platform === "win32";
const target = `${windows ? "windows" : "linux"}-${process.arch}`;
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
const cli = windows ? ["cmd.exe", "/d", "/c", installed] : [installed];
const config = join(home, "config");
const state = join(home, "state");
process.chdir(home);
assert.equal(fallback(), join(state, "opencode", "service.json"));
let ids = ["first"];
let offline = false;
let payload = Buffer.from("old version");
let requests = 0;
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  fetch(r) {
    const path = new URL(r.url).pathname;
    if (path === "/" + asset) return new Response(payload);
    if (path === "/SHA256SUMS")
      return new Response(`${Bun.SHA256.hash(payload, "hex")}  ${asset}\n`);
    if (path !== "/v1/models") return new Response("", { status: 404 });
    if (r.headers.get("authorization") !== "Bearer mock-key")
      return new Response("", { status: 401 });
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
let started = false;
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
  const { root } = paths();
  assert.equal(root, join(config, "opencode", "xcsync"));
  mkdirSync(root, { recursive: true });
  await run(["opencode", "service", "set", "port", String(server.port! + 1)]);
  let c = await client();
  started = true;
  const base = server.url.origin + "/v1";
  const account = await c.credential.create({
    integrationID: "xcsync-ci",
    value: { type: "key", key: "mock-key", metadata: { base } },
    activate: true,
  });
  write(
    join(root, "profiles.json"),
    JSON.stringify([
      {
        name: "ci",
        base,
        credential: account.id,
        protocol: "chat",
        minutes: 0,
        picks: null,
      },
    ]),
  );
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
  await run(["opencode", "service", "stop"]);
  await run([...cli, "sync"]);
  c = await client();
  await checkModels(ids);
  ids = ["org/second"];
  await run([...cli, "sync"]);
  await checkModels(ids);
  offline = true;
  await run([...cli, "sync"], 1);
  assert.match(await run([...cli, "status"]), /503/);
  await checkModels(ids);
  assert.equal(requests, 3);
  console.log(
    `${target} ${version} passed install, update, discovery, rotation and outage checks`,
  );
} finally {
  server.stop(true);
  if (started) await run(["opencode", "service", "stop"]);
}
