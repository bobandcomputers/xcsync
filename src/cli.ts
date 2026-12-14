import * as ui from "@clack/prompts";
import { join } from "node:path";
import { rmSync } from "node:fs";
import { version } from "../package.json";
import { discover, endpoint, Problem } from "./discovery";
import { apply, client, paths, providerKey, testProvider } from "./opencode";
import { uninstall } from "./opencode/uninstall";
import { checkModel } from "./model-check";
import {
  profiles,
  cached,
  cacheFile,
  saveCatalog,
  visible,
  idFor,
  type Profile,
} from "./state";

const cancel = Symbol();
// Clack supplies the prompt colors and guide marks; concise scene-like labels
// give the CLI its anime influence without adding art or reducing readability.
const intro = () => {
  const mark = ui.unicodeOr("✦", "*");
  ui.intro(`${mark} xcsync ${version}  /  OpenCode ${mark}`);
};
async function ask<T>(
  prompt: Promise<T | typeof ui.CANCEL_SYMBOL>,
): Promise<T> {
  const answer = await prompt;
  if (typeof answer === "symbol") throw cancel;
  return answer;
}
function choose(message: string, choices: Record<string, string>) {
  return ask(
    ui.select({
      message,
      options: Object.entries(choices).map(([value, label]) => ({
        value,
        label,
      })),
    }),
  );
}
const confirm = (message: string, initialValue = true) =>
  ask(ui.confirm({ message, initialValue }));
const keyPrompt = () =>
  ask(
    ui.password({
      message: "API key",
      mask: "*",
      validate: (v) => (!v?.trim() ? "Enter your provider key." : undefined),
    }),
  );
const interval = async () =>
  Number(
    await choose("Refresh while OpenCode is running", {
      m15: "Every 15 minutes",
      m5: "Every 5 minutes",
      m30: "Every 30 minutes",
      m60: "Every hour",
      m0: "Manual only",
    }).then((s) => s.slice(1)),
  );
const failure = (e: unknown) =>
  e instanceof Problem
    ? e.message
    : "Could not complete xcsync. Check OpenCode service status and directory permissions.";
async function selectModels(ids: string[], selected: string[] | null = null) {
  if (
    (await choose(`${ids.length} models listed`, {
      all: "All available models, including future additions",
      some: "Choose models by name",
    })) === "all"
  )
    return null;
  return pickModels(ids, selected ?? []);
}
function pickModels(ids: string[], selected: string[] = []) {
  const options = [...new Set([...ids, ...selected])].map((value) => ({
    value,
    label: value,
    hint: ids.includes(value) ? undefined : "currently unavailable",
  }));
  return ask(
    ui.autocompleteMultiselect({
      message: "Search models and select with Tab",
      options,
      required: true,
      initialValues: selected,
    }),
  );
}
async function fetchList(base: string, key: string) {
  const progress = ui.spinner();
  progress.start("Checking /models");
  try {
    const ids = await discover(base, key);
    progress.stop("Model list received");
    return ids;
  } catch (e) {
    progress.stop("Discovery failed");
    throw e;
  }
}
async function connect(root: string, all: Profile[], previous?: Profile) {
  if (!previous)
    await choose("Choose your coding world", { opencode: "OpenCode" });
  const name =
    previous?.name ??
    (await ask(
      ui.text({
        message: "Provider ID",
        placeholder: "work",
        validate: (v) =>
          !v || !/^[a-z0-9][a-z0-9_-]{0,47}$/.test(v)
            ? "Use 1 to 48 lowercase letters, numbers, underscores or hyphens. Start with a letter or number."
            : all.some((p) => p.name === v)
              ? "ID in use. Choose a different ID for each account."
              : undefined,
      }),
    ));
  const base =
    previous?.base ??
    endpoint(
      await ask(
        ui.text({
          message: "API base URL",
          placeholder: "https://api.example.com/v1",
          validate: (v) => {
            try {
              endpoint(v ?? "");
            } catch (e) {
              return failure(e);
            }
          },
        }),
      ),
    );
  ui.log.info(`Using ${base}/models`);
  const key = (await keyPrompt()).trim();
  const ids = await fetchList(base, key);
  const protocol =
    previous?.protocol ??
    ((await choose("Request format", {
      chat: "Chat Completions",
      responses: "Responses API",
    })) as Profile["protocol"]);
  const picks = previous ? previous.picks : await selectModels(ids);
  const minutes = previous?.minutes ?? (await interval());
  const integrationID = idFor(name);
  if (
    !(await confirm(`Save the key in OpenCode and configure ${integrationID}?`))
  )
    throw cancel;
  const c = await client();
  const accounts = await c.credential.list();
  if (
    accounts.some(
      (a) => a.integrationID === integrationID && a.id !== previous?.credential,
    )
  )
    throw new Problem(
      "This ID already has an OpenCode account. Use a different provider ID.",
    );
  if (
    !previous &&
    (await c.provider.list()).data.some((p) => p.id === integrationID)
  )
    throw new Problem(
      "Provider already exists in OpenCode. Choose another ID.",
    );
  const cred = await c.credential.create({
    integrationID,
    label: "xcsync " + name,
    value: { type: "key", key, metadata: { base } },
    activate: true,
  });
  const profile = { base, name, credential: cred.id, minutes, picks, protocol };
  try {
    saveCatalog(root, profile, ids);
    apply([...all.filter((p) => p.name !== name), profile]);
  } catch (e) {
    await c.credential.remove({ credentialID: cred.id });
    throw e;
  }
  if (previous)
    await c.credential.remove({ credentialID: previous.credential });
  ui.log.success(
    `Saved ${visible(profile, ids).length} models. Select ${integrationID} in OpenCode with /models.`,
  );
}
async function sync(root: string, all: Profile[]) {
  const accounts = await (await client()).credential.list();
  let failed = false;
  for (const p of all) {
    const old = cached(root, p)?.ids ?? [];
    try {
      const ids = await discover(p.base, providerKey(p, accounts));
      saveCatalog(root, p, ids);
      console.log(`${p.name}  ${visible(p, ids).length} enabled`);
      for (const id of ids) if (!old.includes(id)) console.log(`  + ${id}`);
      for (const id of old) if (!ids.includes(id)) console.log(`  - ${id}`);
    } catch (e) {
      failed = true;
      if (old.length) saveCatalog(root, p, old, failure(e));
      console.error(`${p.name}  ${failure(e)}`);
    }
  }
  if (failed) process.exitCode = 1;
}
async function manage(root: string, all: Profile[]) {
  const p = await ask(
    ui.select({
      message: "Provider",
      options: all.map((value) => ({ label: value.name, value })),
    }),
  );
  const action = await choose(p.base, {
    models: "Choose models",
    test: "Test model replies",
    auto: "Change refresh interval",
    key: "Replace API key",
    remove: "Remove provider",
    back: "Back",
  });
  if (action === "back") return;
  if (action === "key") return connect(root, all, p);
  if (action === "test") return testModels(root, p);
  if (action === "remove") {
    if (
      !(await confirm(
        `Remove ${p.name} and its saved key? This cannot be undone.`,
      ))
    )
      return;
    const c = await client();
    apply(all.filter((x) => x !== p));
    rmSync(join(root, "backup.json"), { force: true });
    rmSync(cacheFile(root, p), { force: true });
    const account = (await c.credential.list()).find(
      (a) => a.id === p.credential && a.integrationID === idFor(p.name),
    );
    if (account) await c.credential.remove({ credentialID: account.id });
  } else {
    if (action === "models") {
      const ids = cached(root, p)?.ids;
      if (!ids) throw new Problem("Run xcsync sync first.");
      p.picks = await selectModels(ids, p.picks);
    } else p.minutes = await interval();
    apply(all);
  }
  ui.log.success("OpenCode settings updated.");
}
async function testModels(root: string, p: Profile) {
  const ids = cached(root, p)?.ids;
  if (!ids?.length) throw new Problem("Run xcsync sync first.");
  const enabled = visible(p, ids);
  const scope = await choose(`Which models do you want to test on ${p.name}?`, {
    ...(enabled.length && enabled.length < ids.length
      ? { enabled: `Enabled models (${enabled.length})` }
      : {}),
    all: `All listed models (${ids.length})`,
    some: "Choose models by name",
  });
  const models =
    scope === "some"
      ? await pickModels(ids)
      : scope === "enabled"
        ? enabled
        : ids;
  if (
    !(await confirm(
      `Ask each model to say hello through OpenCode (${models.length} ${models.length === 1 ? "request" : "requests"})? Provider charges may apply.`,
      false,
    ))
  )
    return;

  const c = await client();
  const providerID = await testProvider(c.provider, p, root);
  let replied = 0;
  for (const [index, id] of models.entries()) {
    const controller = new AbortController();
    const progress = ui.spinner({ onCancel: () => controller.abort() });
    progress.start(`Testing ${id} (${index + 1}/${models.length})`);
    const result = await checkModel(c, providerID, id, controller.signal);
    if (progress.isCancelled) {
      process.exitCode = 130;
      return;
    }
    if (result.status === "replied") {
      replied++;
      progress.stop(`${id} replied (${result.elapsed} ms)  ${result.message}`);
    } else {
      progress.error(`${id} failed (${result.elapsed} ms)  ${result.error}`);
    }
  }
  const failed = models.length - replied;
  ui.outro(`${p.name}  ${replied} replied, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}
async function removeXcsync(root: string, entry: string, skipConfirm: boolean) {
  if (
    !skipConfirm &&
    !(await confirm(
      "Uninstall xcsync? This removes its API keys, OpenCode plugin, local data and installed files. This cannot be undone.",
    ))
  ) {
    ui.log.info("Uninstall cancelled.");
    return;
  }
  const result = await uninstall(root, entry, (await client()).credential);
  ui.log.success(
    `Removed xcsync, ${result.accounts} saved API key(s), plugin and local data.`,
  );
  if (result.deferred)
    ui.log.info(
      "Windows will remove the launcher, bundle, checksums and PATH entry after this command exits.",
    );
  ui.log.info(
    "Restart OpenCode to unload the plugin from the current process.",
  );
}
async function main() {
  const command = process.argv[2];
  if (["--version", "-v"].includes(command ?? ""))
    return console.log(`xcsync ${version}`);
  if (
    command &&
    ![
      "configure",
      "providers",
      "restore",
      "sync",
      "status",
      "uninstall",
    ].includes(command)
  ) {
    if (!["--help", "-h"].includes(command)) process.exitCode = 2;
    return console.log(
      `xcsync ${version}\n\nRun xcsync for the wizard.\n  configure   Add a provider\n  providers   Test model replies or change models, refresh interval or API key\n  sync        Fetch current model lists\n  status      Show last refresh and errors\n  restore     Restore previous model and refresh preferences\n  uninstall   Remove xcsync, its keys, plugin and local data\n              Add --yes to skip the confirmation prompt`,
    );
  }
  const skipUninstallConfirm = process.argv[3] === "--yes";
  if (
    command === "uninstall" &&
    (process.argv.length > (skipUninstallConfirm ? 4 : 3) ||
      (process.argv[3] && !skipUninstallConfirm))
  ) {
    process.exitCode = 2;
    return console.log("Usage: xcsync uninstall [--yes]");
  }
  if (!Bun.which("opencode"))
    throw new Problem(
      "Install OpenCode v2.4.3 or newer first. See https://opencode.ai/docs/",
    );
  const { root, entry } = paths();
  if (command === "uninstall") {
    if (!skipUninstallConfirm && !process.stdin.isTTY)
      throw new Problem("Run xcsync uninstall in an interactive terminal.");
    return removeXcsync(root, entry, skipUninstallConfirm);
  }
  const all = profiles(root);
  if (command === "status") {
    if (!all.length) return console.log("No providers. Run xcsync configure.");
    for (const p of all) {
      const c = cached(root, p);
      console.log(
        `${idFor(p.name)}  ${visible(p, c?.ids ?? []).length} enabled  ${p.minutes ? p.minutes + " min" : "manual"}  ${c?.checked ? new Date(c.checked).toLocaleString() : "never synced"}${c?.error ? "  " + c.error : ""}`,
      );
    }
    return;
  }
  if (command !== "sync" && !process.stdin.isTTY)
    throw new Problem(
      "Open an interactive terminal for the wizard. Use sync or status for scripts.",
    );
  if (!command) intro();
  const action =
    command ??
    (await choose(
      "Choose your next move",
      all.length
        ? {
            sync: "Sync model roster",
            providers: "Manage provider roster",
            configure: "Add provider",
            restore: "Restore preferences",
            exit: "Exit",
          }
        : { configure: "Begin provider setup", exit: "Exit" },
    ));
  if (action === "exit") return;
  if (action === "configure") return connect(root, all);
  if (!all.length) throw new Problem("Run xcsync configure first.");
  if (action === "sync") {
    apply(all, false);
    return sync(root, all);
  }
  if (action === "providers") return manage(root, all);
  const old = profiles(root, "backup.json");
  const changes = all.map((p) => {
    const before = old.find((o) => o.name === p.name);
    return before ? { ...p, minutes: before.minutes, picks: before.picks } : p;
  });
  if (!old.length) throw new Problem("No saved preferences yet.");
  if (
    await confirm("Restore previous model selections and refresh intervals?")
  ) {
    apply(changes);
    ui.log.success("Preferences restored.");
  }
}
main().catch((e) => {
  if (e === cancel) ui.cancel("Cancelled.");
  else {
    console.error(failure(e));
    process.exitCode = 1;
  }
});
