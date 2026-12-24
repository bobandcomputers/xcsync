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
import { resolve, join, dirname, delimiter } from "node:path";
import { version } from "../package.json";
import { checkModel } from "../src/model-check";
import { client, modelDetails, paths, testProvider } from "../src/opencode";
import { resolveOpenCodeCommand } from "../src/opencode/command";
import {
  cacheFile,
  cached,
  openCodeDefaultsVisible,
  profiles,
  replyChecks,
  saveCatalog,
  write,
  type Profile,
} from "../src/state";
import { fallback } from "@opencode/client/service";

const windows = process.platform === "win32";
const target = `${windows ? "windows" : "linux"}-${process.arch}`;
const opencode = resolveOpenCodeCommand()[0];
assert.ok(opencode, "OpenCode Desktop or CLI was not found");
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
  const existing = Bun.which("xcsync");
  if (existing && env.PATH) {
    env.PATH = env.PATH.split(delimiter)
      .filter((dir) => resolve(dir) !== dirname(existing))
      .join(delimiter);
  }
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
    XCSYNC_OPENCODE_CLI:
      windows && opencode[0] === "cmd.exe" ? opencode[3] : opencode[0],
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
      join(dirname(installed), "xcsync-launcher.ps1"),
      join(dirname(installed), "xcsync-launcher.ps1.sha256"),
    ]
  : [installed, installed + ".js", installed + ".sha256"];
const cli = windows ? ["cmd.exe", "/d", "/c", installed] : [installed];
const config = join(home, "config");
const state = join(home, "state");
process.chdir(home);
assert.equal(fallback(), join(state, "opencode", "service.json"));
let models: { id: string; [key: string]: unknown }[] = [
  {
    id: "first",
    tool_call: false,
    context_length: 32768,
    max_output_tokens: 4096,
    supports_vision: false,
    reasoning_efforts: ["low", "high"],
    pricing: { prompt: "0.000001", completion: "0.000002" },
  },
  { id: "org/hidden" },
  { id: "google/gemini-nano-banana-3" },
];
let offline = false;
let payload = Buffer.from("old version");
let requests = 0;
let key = "mock-key";
const generations: string[] = [];
let failReplyFor: string | undefined;
let lastEffort: unknown;
const server = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(r) {
    const path = new URL(r.url).pathname;
    if (path === "/" + asset) return new Response(payload);
    if (path === "/SHA256SUMS")
      return new Response(`${Bun.SHA256.hash(payload, "hex")}  ${asset}\n`);
    if (r.headers.get("authorization") !== `Bearer ${key}`)
      return new Response("", { status: 401 });
    const backup = path === "/backup/v1/chat/completions";
    if ((path === "/v1/chat/completions" || backup) && r.method === "POST") {
      const { model, stream, reasoning_effort } = (await r.json()) as {
        model: string;
        stream: boolean;
        reasoning_effort?: string;
      };
      lastEffort = reasoning_effort;
      generations.push(backup ? `backup:${model}` : model);
      if (backup || model === failReplyFor)
        return new Response("No reply", { status: 400 });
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
      : Response.json({ data: models });
  },
});
async function run(cmd: string[], exit = 0) {
  if (windows) console.log(`Running ${cmd.join(" ")}`);
  const proc = Bun.spawn(cmd, {
    env: { ...process.env },
    stdout: "pipe",
    stderr: "inherit",
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const reader = proc.stdout.getReader();
  const chunks: Uint8Array[] = [];
  let outputDone = false;
  const readOutput = (async () => {
    try {
      for (;;) {
        const result = await reader.read();
        if (result.done) break;
        if (result.value) chunks.push(result.value);
      }
    } catch {
      // A descendant may keep the Windows pipe open after the command exits.
    } finally {
      outputDone = true;
      reader.releaseLock();
    }
  })();
  const completed = proc.exited.then(async (code) => {
    if (!outputDone) {
      await Promise.race([readOutput, Bun.sleep(1000)]);
      if (!outputDone) await reader.cancel().catch(() => {});
    }
    await readOutput;
    return [Buffer.concat(chunks).toString(), code] as const;
  });
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      proc.kill();
      reader.cancel().catch(() => {});
      if (windows && proc.pid !== undefined)
        Bun.spawn(["taskkill", "/PID", String(proc.pid), "/T", "/F"], {
          stdout: "ignore",
          stderr: "ignore",
        });
      reject(new Error(`Timed out after 120 seconds: ${cmd.join(" ")}`));
    }, 120000);
  });
  try {
    const [text, code] = await Promise.race([completed, timedOut]);
    assert.equal(code, exit, `${cmd.join(" ")}\n${text}`);
    return text.trim();
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
// Bun's pseudo-terminal lets the Linux jobs drive the installed wizard.
async function wizard(args: string[], prompts: [string, string][], exit = 0) {
  let output = "";
  let offset = 0;
  const decoder = new TextDecoder();
  const proc = Bun.spawn([...cli, ...args], {
    env: { ...process.env, TERM: "xterm-256color" },
    terminal: {
      cols: 120,
      rows: 40,
      data(term, bytes) {
        output += Bun.stripANSI(decoder.decode(bytes, { stream: true }));
        const next = prompts[0];
        if (!next || !output.slice(offset).includes(next[0])) return;
        offset = output.length;
        prompts.shift();
        term.write(next[1]);
      },
    },
  });
  const timeout = setTimeout(() => proc.kill(), 15000);
  try {
    assert.equal(
      await proc.exited,
      exit,
      `Wizard stopped at ${prompts[0]?.[0]}\n${output.slice(-500)}`,
    );
    assert.equal(prompts.length, 0);
    return output;
  } finally {
    clearTimeout(timeout);
    proc.terminal?.close();
  }
}
function manageProvider(action: number, steps: [string, string][], exit = 0) {
  return wizard(
    ["providers"],
    [
      ["Provider", "\r"],
      ["Remove provider", "\x1b[B".repeat(action) + "\r"],
      ...steps,
    ],
    exit,
  );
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
  const configFile = join(config, "opencode", "opencode.json");
  const configText = JSON.stringify({
    $schema: "https://opencode.ai/config.json",
    providers: {
      fixture: {
        package: "@opencode/ai/providers/openai-compatible",
        settings: { baseURL: server.url.origin + "/v1" },
        models: {
          first: { name: "Other provider's first model", type: "chat" },
        },
      },
    },
  });
  writeFileSync(configFile, configText);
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
  write(
    cacheFile(root, profile),
    JSON.stringify({ ids: ["first", "org/hidden"], checked: 42, attempt: 42 }),
  );
  async function checkModels(
    expected: string[],
    context?: number,
    tools?: boolean,
  ) {
    const deadline = Date.now() + 30000;
    for (;;) {
      const registered = (await c.model.list()).data.filter(
        (m) => m.providerID === "xcsync-ci",
      );
      const ids = registered.map((m) => m.id).sort();
      if (
        (ids.join() === expected.join() &&
          (!context || registered[0]?.limit.context === context) &&
          (tools === undefined ||
            registered[0]?.capabilities.tools === tools)) ||
        Date.now() > deadline
      ) {
        assert.deepEqual(ids, expected);
        if (context) assert.equal(registered[0]?.limit.context, context);
        if (tools !== undefined)
          assert.equal(registered[0]?.capabilities.tools, tools);
        return registered[0];
      }
      await Bun.sleep(500);
    }
  }
  async function checkPicker(showDefaults: boolean) {
    const deadline = Date.now() + 30000;
    for (;;) {
      // model.list omits disabled models. Both providers deliberately use the same model ID.
      const picker = (await c.model.list()).data;
      const others = picker.filter((m) => m.providerID !== "xcsync-ci");
      const matches = showDefaults
        ? others.some((m) => m.providerID === "fixture" && m.id === "first")
        : others.length === 0;
      if (matches || Date.now() > deadline) {
        assert.ok(
          matches,
          `Expected other providers to be ${showDefaults ? "visible" : "hidden"}`,
        );
        assert.deepEqual(
          picker.filter((m) => m.providerID === "xcsync-ci").map((m) => m.id),
          ["first"],
        );
        assert.ok(
          (await c.provider.list()).data.some((p) => p.id === "fixture"),
        );
        return others
          .filter((m) => m.providerID === "opencode")
          .map((m) => m.id)
          .sort();
      }
      await Bun.sleep(500);
    }
  }
  await run([...opencode, "service", "stop"]);
  assert.match(await run([...cli, "sync"]), /~ first \(metadata changed\)/);
  const diagnosis = JSON.parse(await run([...cli, "doctor", "--json"])) as {
    ok?: boolean;
  };
  assert.equal(diagnosis.ok, true, JSON.stringify(diagnosis));
  const status = JSON.parse(await run([...cli, "status", "--json"])) as {
    ok?: boolean;
  };
  assert.equal(status.ok, true, JSON.stringify(status));
  c = await client();
  const first = await checkModels(["first"], 32768);
  assert.equal(openCodeDefaultsVisible(root), true);
  const builtInModels = await checkPicker(true);
  for (const mode of ["hide", "show"]) {
    const show = mode === "show";
    const label = show
      ? "Show OpenCode default models"
      : "Hide OpenCode defaults";
    const message = show ? /xcsync and other providers/ : /xcsync only/;
    if (!windows) {
      const output = await wizard([], [[label, "\x1b[B".repeat(4) + "\r"]]);
      assert.match(output, message);
      assert.equal(openCodeDefaultsVisible(root), show);
    }
    assert.match(await run([...cli, "defaults", mode]), message);
    assert.match(await run([...cli, "defaults"]), message);
    assert.equal(openCodeDefaultsVisible(root), show);
    assert.deepEqual(await checkPicker(show), show ? builtInModels : []);
    const savedStatus = JSON.parse(await run([...cli, "status", "--json"]));
    assert.equal(savedStatus.showOpenCodeDefaults, show);
    assert.deepEqual(profiles(root), [profile]);
    assert.equal(existsSync(join(root, "backup.json")), false);
    assert.equal(readFileSync(configFile, "utf8"), configText);
  }
  assert.equal(first?.capabilities.tools, false);
  assert.deepEqual(first.capabilities.input, ["text"]);
  assert.equal(first.limit.context, 32768);
  assert.equal(first.limit.output, 4096);
  assert.equal(first.cost[0]?.output, 2);
  assert.deepEqual(
    first.variants.map((v) => v.id),
    ["low", "high"],
  );
  const details = await modelDetails(c, profile, root);
  assert.equal(details.first?.sources.tools, "provider");
  assert.equal(details.first?.values.tools, first.capabilities.tools);
  assert.equal(details["google/gemini-nano-banana-3"]?.values.type, "image");
  assert.equal(details["google/gemini-nano-banana-3"]?.values.tools, false);
  assert.equal(details["org/hidden"]?.sources.tools, "default");
  const initialTable = Bun.stripANSI(await run([...cli, "models"]));
  assert.match(initialTable, /Model\s*│ Last active\s*│ #\s*│ Providers/);
  assert.match(initialTable, /first\s*│\s*⚪\s*│\s*1\s*│ ci/);
  if (!windows) {
    const listing = await manageProvider(1, []);
    assert.match(listing, /google\/gemini-nano-banana-3/);
    assert.match(listing, /Available but not enabled/);
    const inspect = await manageProvider(3, [["Search models by name", "\r"]]);
    assert.match(inspect, /Tool calling: no \(provider\)/);
    const overrideTools = (answer: string) =>
      manageProvider(5, [
        ["Search models by name", "\r"],
        ["Choose a field to override or reset", "\r"],
        ["Automatic detection", answer],
      ]);
    await overrideTools("\x1b[B\r");
    await checkModels(["first"], 32768, true);
    key = "mock-replacement";
    await manageProvider(7, [
      ["API base URL", "\r"],
      ["API key", key + "\r"],
      ["Save the key in OpenCode", "\r"],
    ]);
    const replacement = profiles(root)[0]!;
    assert.notEqual(replacement.credential, profile.credential);
    assert.deepEqual(replacement.picks, profile.picks);
    assert.deepEqual(replacement.overrides?.first, { tools: true });
    profile.credential = replacement.credential;
    await overrideTools("\r");
    await checkModels(["first"], 32768, false);
    assert.equal(profiles(root)[0]?.overrides, undefined);
    const replyTest = (confirm: boolean) =>
      manageProvider(
        2,
        [
          ["All text chat models", "\x1b[B\r"],
          ["Provider charges may apply", confirm ? "\x1b[D\r" : "\r"],
        ],
        confirm ? 1 : 0,
      );
    const replyOptions = await replyTest(false);
    assert.match(replyOptions, /All text chat models \(2\)/);
    assert.deepEqual(generations, []);
    failReplyFor = "org/hidden";
    assert.match(await replyTest(true), /1 replied, 1 failed/);
    failReplyFor = undefined;
    await replyTest(false);
    for (const table of [
      Bun.stripANSI(await run([...cli, "models"])),
      await manageProvider(1, []),
    ]) {
      assert.match(
        table,
        /first\s*│\s*✅ \d{2}-\d{2} \d{2}:\d{2}\s*│\s*1\s*│ ci/,
      );
      assert.match(
        table,
        /org\/hidden\s*│\s*❌ \d{2}-\d{2} \d{2}:\d{2}\s*│\s*1\s*│ ci/,
      );
      assert.match(
        table,
        /google\/gemini-nano-banana-3\s*│\s*⚪\s*│\s*1\s*│ ci/,
      );
    }
    assert.deepEqual(generations, ["first", "org/hidden"]);

    const backupBase = server.url.origin + "/backup/v1";
    const backupAccount = await c.credential.create({
      integrationID: "xcsync-backup",
      value: { type: "key", key, metadata: { base: backupBase } },
      activate: true,
    });
    const backup: Profile = {
      name: "backup",
      base: backupBase,
      credential: backupAccount.id,
      protocol: "chat",
      minutes: 0,
      picks: ["backup-only"],
      overrides: { first: { type: "image" } },
    };
    saveCatalog(root, backup, {
      ids: ["backup-only", "first", "org/hidden"],
      metadata: {},
    });
    const profileFile = join(root, "profiles.json");
    const before = readFileSync(profileFile, "utf8");
    const withBackup = JSON.stringify([profile, backup]);
    write(profileFile, withBackup);
    const saved = replyChecks(root, profile);
    const declined = await wizard(
      ["replies"],
      [
        ["Choose one model to test across providers", "first\r"],
        ["Provider charges may apply", "\r"],
      ],
    );
    assert.match(declined, /on ci \(1 request\)/);
    assert.doesNotMatch(declined, /google\/gemini-nano-banana-3/);
    assert.deepEqual(generations, ["first", "org/hidden"]);
    assert.deepEqual(replyChecks(root, profile), saved);
    assert.deepEqual(Object.keys(replyChecks(root, backup)), []);

    // The shared model comes first, even though it is disabled on both accounts.
    const comparison = await wizard(
      [],
      [
        ["List models by provider", "\x1b[B\r"],
        ["Choose one model to test across providers", "\r"],
        ["Provider charges may apply", "\x1b[D\r"],
      ],
      1,
    );
    assert.match(
      comparison,
      /Manage providers.*Reply check by model.*List models by provider/s,
    );
    assert.match(comparison, /on backup, ci \(2 requests\)/);
    assert.match(comparison, /backup failed \(\d+ ms\)/);
    assert.match(comparison, /ci replied \(\d+ ms\)  Hello!/);
    assert.match(comparison, /org\/hidden  1 replied, 1 failed/);
    assert.deepEqual(generations.slice(2), ["backup:org/hidden", "org/hidden"]);
    assert.equal(replyChecks(root, backup)["org/hidden"]?.status, "failed");
    assert.equal(replyChecks(root, profile)["org/hidden"]?.status, "replied");
    assert.deepEqual(replyChecks(root, profile).first, saved.first);
    assert.equal(readFileSync(profileFile, "utf8"), withBackup);
    write(profileFile, before);
    await c.credential.remove({ credentialID: backupAccount.id });
  }
  const providerID = await testProvider(c.provider, profile, root);
  const result = await checkModel(c, providerID, "org/hidden");
  assert.equal(result.status, "replied", JSON.stringify(result));
  assert.equal(result.message, "Hello!");
  await c.experimental.generate.text({
    model: { providerID, id: "first", variant: "high" },
    prompt: "Hello",
  });
  assert.equal(lastEffort, "high");
  assert.deepEqual((await c.session.list()).data, []);
  await checkModels(["first"]);
  models[0]!.context_length = 65536;
  assert.match(await run([...cli, "sync"]), /~ first \(metadata changed\)/);
  await checkModels(["first"], 65536);
  const report = JSON.parse(await run([...cli, "models", "--json"]));
  const last = report.models[0].lastCheck;
  if (windows) assert.equal(last, null);
  else {
    assert.equal(last.status, "replied");
    assert.equal(last.provider, "ci");
    assert.ok(last.checked > 0);
  }
  profile.overrides = {
    first: { context: 8192, tools: true },
    "org/second": { tools: false },
  };
  write(join(root, "profiles.json"), JSON.stringify([profile]));
  assert.equal((await checkModels(["first"], 8192))?.capabilities.tools, true);
  models = [{ id: "org/second", context_length: 16384 }];
  await run([...cli, "sync"]);
  assert.equal(
    (await checkModels(["org/second"], 16384))?.capabilities.tools,
    false,
  );
  offline = true;
  await run([...cli, "sync"], 1);
  assert.match(await run([...cli, "status"], 1), /503/);
  await checkModels(["org/second"], 16384);
  assert.equal(cached(root, profile)?.metadata["org/second"]?.context, 16384);
  assert.equal(requests, windows ? 6 : 7);
  assert.deepEqual(
    generations,
    windows
      ? ["org/hidden", "first"]
      : [
          "first",
          "org/hidden",
          "backup:org/hidden",
          "org/hidden",
          "org/hidden",
          "first",
        ],
  );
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
    `${target} ${version} passed install, update, sync, doctor, model registration, picker visibility, inspection, override, reply, outage and uninstall checks`,
  );
} finally {
  server.stop(true);
  if (started) await run([...opencode, "service", "stop"]);
  if (windows && originalUserPath !== undefined)
    await powershell(
      `[Environment]::SetEnvironmentVariable('Path', ${quotePowerShell(originalUserPath)}, 'User')`,
    );
}
