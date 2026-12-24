import * as ui from "@clack/prompts";
import { styleText } from "node:util";
import { join } from "node:path";
import { rmSync } from "node:fs";
import { version } from "../package.json";
import { mapLimit } from "./concurrency";
import { discoverModels, endpoint, Problem, type Inventory } from "./discovery";
import {
  apply,
  client,
  modelDetails,
  paths,
  providerKey,
  testProvider,
} from "./opencode";
import { uninstall } from "./opencode/uninstall";
import { checkModel } from "./model-check";
import { checkToolCalling } from "./tool-check";
import {
  modelsByProvider,
  providerModelRows,
  textModelIDs,
} from "./model-list";
import { modelTable, replyLegend } from "./model-table";
import { providerExport } from "./provider-export";
import { doctor as runDoctor, printDoctor } from "./doctor";
import {
  claudeGatewaySettings,
  claudeGatewayRoot,
  claudeModelMasks,
  claudeRouteID,
  isClaudeEffort,
  newClaudeGatewaySettings,
  rotateClaudeGatewayToken,
  saveClaudeGatewaySettings,
  startClaudeGateway,
  type ClaudeRoute,
} from "./claude-gateway";
import {
  describeModel,
  displayValue,
  fields,
  labels,
  parseSetting,
  prices,
} from "./model-details";
import {
  claudeEfforts,
  efforts,
  inferType,
  modalities,
  modelTypes,
  outputType,
  type Metadata,
} from "./metadata";
import {
  profiles,
  cached,
  cacheFile,
  saveCatalog,
  setOverride,
  visible,
  idFor,
  knownBases,
  rememberBase,
  replyCheckFile,
  replyChecks,
  saveReplyCheck,
  saveToolCheck,
  openCodeDefaultsVisible,
  setOpenCodeDefaultsVisible,
  toolCheckFile,
  toolChecks,
  validModelPattern,
  type Profile,
} from "./state";

const cancel = Symbol();
// Clack supplies the prompt colors and guide marks; concise scene-like labels
// give the CLI its anime influence without adding art or reducing readability.
const intro = () => {
  const mark = ui.unicodeOr("✦", "*");
  ui.intro(`${mark} xcsync ${version}  /  OpenCode + Claude ${mark}`);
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
type ModelSelection = Pick<Profile, "picks" | "modelRules">;

function modelPatterns(raw: string) {
  return [
    ...new Set(
      raw
        .split(",")
        .map((pattern) => pattern.trim())
        .filter(Boolean),
    ),
  ];
}

async function askModelPatterns(message: string, current: string[] = []) {
  const raw = await ask(
    ui.text({
      message,
      placeholder: "claude-*, anthropic/claude-*",
      initialValue: current.join(", "),
      validate: (value) =>
        modelPatterns(value ?? "").some(
          (pattern) => !validModelPattern(pattern),
        )
          ? "Use comma-separated model patterns. * matches any characters."
          : undefined,
    }),
  );
  return modelPatterns(raw);
}

async function selectModels(
  { ids, metadata }: Inventory,
  profile?: Profile,
): Promise<ModelSelection> {
  const mode = await choose(`${ids.length} models listed`, {
    all: "All available models, including future additions",
    some: "Choose models by name",
    rules: "Filter models by ID patterns",
  });
  if (mode === "all") return { picks: null, modelRules: undefined };
  if (mode === "rules") {
    const current = profile?.modelRules;
    const include = await askModelPatterns(
      "Include patterns (blank includes all models)",
      current?.include,
    );
    const exclude = await askModelPatterns(
      "Exclude patterns (these always win)",
      current?.exclude,
    );
    const modelRules =
      include.length || exclude.length ? { include, exclude } : undefined;
    return { picks: null, modelRules };
  }
  const picks = await pickModels(ids, profile?.picks ?? [], (id) => {
    const user = profile?.overrides?.[id];
    const provider = metadata[id];
    return (
      user?.type ??
      outputType(user?.output) ??
      provider?.type ??
      outputType(provider?.output) ??
      inferType(id)
    );
  });
  return { picks, modelRules: undefined };
}
function pickModels(
  ids: string[],
  selected: string[] = [],
  hint?: (id: string) => string | undefined,
) {
  const listed = new Set(ids);
  const options = [...new Set([...ids, ...selected])].map((value) => ({
    value,
    label: value,
    hint: listed.has(value) ? hint?.(value) : "currently unavailable",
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
async function fetchList(
  base: string,
  key: string,
  protocol: Profile["protocol"],
) {
  const progress = ui.spinner();
  progress.start("Checking /models");
  try {
    const models = await discoverModels(base, key, protocol);
    progress.stop("Model list received");
    return models;
  } catch (e) {
    progress.stop("Discovery failed");
    throw e;
  }
}
async function baseURL(
  root: string,
  all: Profile[],
  protocol: Profile["protocol"],
) {
  const saved = knownBases(root, all);
  if (saved.length) {
    const selected = await ask(
      ui.select({
        message: "API base URL",
        options: [
          ...saved.map((value) => ({ value, label: value })),
          { value: "new", label: "Enter a new URL" },
        ],
      }),
    );
    if (selected !== "new") return selected;
  }
  return endpoint(
    await ask(
      ui.text({
        message: "API base URL",
        placeholder:
          protocol === "anthropic"
            ? "https://api.anthropic.com/v1"
            : "https://api.example.com/v1",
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
  const protocol =
    previous?.protocol ??
    ((await choose("Request format", {
      chat: "Chat Completions",
      responses: "Responses API",
      anthropic: "Anthropic Messages API",
    })) as Profile["protocol"]);
  const base = await baseURL(root, all, protocol);
  ui.log.info(`Using ${base}/models`);
  const key = (await keyPrompt()).trim();
  const models = await fetchList(base, key, protocol);
  const { ids } = models;
  const selection: ModelSelection = previous
    ? { picks: previous.picks, modelRules: previous.modelRules }
    : await selectModels(models);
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
  const profile = {
    ...previous,
    base,
    name,
    credential: cred.id,
    minutes,
    ...selection,
    protocol,
  };
  try {
    saveCatalog(root, profile, models);
    apply([...all.filter((p) => p.name !== name), profile]);
  } catch (e) {
    await c.credential.remove({ credentialID: cred.id });
    throw e;
  }
  try {
    rememberBase(root, base, all);
  } catch (e) {
    ui.log.info(
      `Provider configured, but the API base URL could not be remembered: ${failure(e)}`,
    );
  }
  if (previous)
    await c.credential.remove({ credentialID: previous.credential });
  ui.log.success(
    `Saved ${visible(profile, ids).length} models. Select ${integrationID} in OpenCode with /models.`,
  );
}

async function configureStandaloneClaude(root: string) {
  const protocol = (await choose("Request format", {
    chat: "Chat Completions",
    responses: "Responses API",
    anthropic: "Anthropic Messages API",
  })) as Profile["protocol"];
  const base = await baseURL(root, [], protocol);
  ui.log.info(`Using ${base}/models`);
  const key = (await keyPrompt()).trim();
  const models = await fetchList(base, key, protocol);
  const selection = await selectModels(models);
  const chosen = visible(
    {
      name: "claude",
      base,
      credential: "local",
      minutes: 0,
      protocol,
      ...selection,
    },
    models.ids,
  );
  if (!chosen.length) throw new Problem("Choose at least one available model.");
  if (chosen.length > claudeModelMasks.length)
    throw new Problem(
      `Choose at most ${claudeModelMasks.length} models so each gateway route can have a distinct Anthropic mask.`,
    );
  const previous = claudeGatewaySettings(root);
  const masks: Record<string, string> = {};
  const usedMasks = new Set<string>();
  for (const id of chosen) {
    const options = claudeModelMasks.filter((mask) => !usedMasks.has(mask));
    const mask = (await choose(
      `Anthropic mask for ${id}`,
      Object.fromEntries(options.map((value) => [value, value])),
    )) as string;
    masks[id] = mask;
    usedMasks.add(mask);
  }
  const settings = newClaudeGatewaySettings(
    "claude",
    chosen,
    previous,
    { base, protocol, apiKey: key },
    masks,
  );
  settings.defaultEffort = await ask(
    ui.select({
      message:
        "Default reasoning effort (higher levels can take longer and cost more)",
      options: claudeEfforts.map((value) => ({ value, label: value })),
      initialValue: settings.defaultEffort,
    }),
  );
  saveClaudeGatewaySettings(root, settings);
  ui.log.success(`Saved ${chosen.length} Claude Desktop model(s).`);
  ui.log.info("Run xcsync claude to start the local gateway.");
}

async function runClaude(root: string) {
  const settings = claudeGatewaySettings(root);
  if (!settings)
    throw new Problem(
      "Run xcsync claude configure to choose a provider and models first.",
    );
  if (!settings.base || !settings.protocol || !settings.apiKey)
    throw new Problem(
      "Run xcsync claude configure to save its provider connection.",
    );
  const profile = {
    name: settings.profile,
    base: settings.base,
    protocol: settings.protocol,
  };
  const used = new Set<string>();
  const routes: ClaudeRoute[] = settings.models.map((upstreamID) => {
    const id = claudeRouteID(upstreamID, settings.modelMasks?.[upstreamID]);
    if (used.has(id))
      throw new Problem(
        "Each Claude Desktop model needs a unique Anthropic mask. Run xcsync claude configure again.",
      );
    used.add(id);
    return {
      profile,
      apiKey: settings.apiKey!,
      id,
      upstreamID,
      defaultEffort: settings.defaultEffort,
    };
  });
  await startClaudeGateway(settings, routes);
}

function rotateClaudeToken(root: string) {
  const settings = claudeGatewaySettings(root);
  if (!settings)
    throw new Problem("Run xcsync claude configure before rotating its key.");
  const next = rotateClaudeGatewayToken(root, settings);
  console.log(`New Claude Desktop gateway API key: ${next.token}`);
  console.log("Restart xcsync claude and update the key in Claude Desktop.");
}

function claudeCommand(options: string[]) {
  const root = claudeGatewayRoot();
  const [action, effort] = options;
  if (!options.length) return runClaude(root);
  if (options.length === 1 && action === "configure")
    return configureStandaloneClaude(root);
  if (options.length === 1 && action === "rotate-token")
    return rotateClaudeToken(root);
  if (
    action !== "effort" ||
    options.length > 2 ||
    (effort !== undefined && !isClaudeEffort(effort))
  ) {
    process.exitCode = 2;
    return console.log(
      `Usage: xcsync claude [configure|rotate-token|effort [${claudeEfforts.join("|")}]]`,
    );
  }
  const settings = claudeGatewaySettings(root);
  if (!settings) throw new Problem("Run xcsync claude configure first.");
  if (effort === undefined) {
    console.log(`Default reasoning effort: ${settings.defaultEffort}`);
    return console.log(`Available levels: ${claudeEfforts.join(", ")}`);
  }
  saveClaudeGatewaySettings(root, { ...settings, defaultEffort: effort });
  console.log(
    `Saved default reasoning effort: ${effort}. Restart xcsync claude to apply it.`,
  );
}

type SyncResult = {
  name: string;
  enabled: number;
  added: string[];
  changed: string[];
  missing: string[];
  checked: number | null;
  staleCatalog: boolean;
  error: string | null;
};

function printSyncResult(result: SyncResult) {
  if (result.error) {
    console.error(`${result.name}  ${result.error}`);
    return;
  }
  console.log(`${result.name}  ${result.enabled} enabled`);
  for (const id of result.added) console.log(`  + ${id}`);
  for (const id of result.changed) console.log(`  ~ ${id} (metadata changed)`);
  for (const id of result.missing) console.log(`  - ${id}`);
}

async function sync(root: string, all: Profile[], json = false) {
  const accounts = await (await client()).credential.list();
  const results = await mapLimit(all, 3, async (p): Promise<SyncResult> => {
    const old = cached(root, p);
    try {
      const models = await discoverModels(
        p.base,
        providerKey(p, accounts),
        p.protocol,
      );
      const { ids } = models;
      saveCatalog(root, p, models);
      const added = ids.filter((id) => !old?.ids.includes(id));
      const changed = ids.filter(
        (id) =>
          old?.ids.includes(id) &&
          JSON.stringify(old.metadata[id]) !==
            JSON.stringify(models.metadata[id]),
      );
      const missing = (old?.ids ?? []).filter((id) => !ids.includes(id));
      const result: SyncResult = {
        name: p.name,
        enabled: visible(p, ids).length,
        added,
        changed,
        missing,
        checked: cached(root, p)?.checked ?? null,
        staleCatalog: false,
        error: null,
      };
      if (!json) printSyncResult(result);
      return result;
    } catch (e) {
      const error = failure(e);
      if (old) saveCatalog(root, p, old, error);
      const result: SyncResult = {
        name: p.name,
        enabled: visible(p, old?.ids ?? []).length,
        added: [],
        changed: [],
        missing: [],
        checked: old?.checked ?? null,
        staleCatalog: Boolean(old),
        error,
      };
      if (!json) printSyncResult(result);
      return result;
    }
  });
  const failed = results.some((result) => result.error !== null);
  if (json)
    console.log(
      JSON.stringify({ version, providers: results, ok: !failed }, null, 2),
    );
  if (failed) process.exitCode = 1;
}

function statusReport(root: string, all: Profile[]) {
  return {
    version,
    root,
    showOpenCodeDefaults: openCodeDefaultsVisible(root),
    providers: all.map((p) => {
      const c = cached(root, p);
      const checks = Object.values(toolChecks(root, p));
      return {
        name: p.name,
        id: idFor(p.name),
        enabled: visible(p, c?.ids ?? []).length,
        cachedModels: c?.ids.length ?? 0,
        staleCatalog: Boolean(c?.error),
        refreshMinutes: p.minutes,
        lastSync: c?.checked ?? null,
        lastAttempt: c?.attempt ?? null,
        error: c?.error ?? null,
        toolChecks: {
          passed: checks.filter((check) => check.status === "passed").length,
          failed: checks.filter((check) => check.status === "failed").length,
          stale: checks.filter((check) => check.stale).length,
          untested: checks.filter((check) => check.status === "untested")
            .length,
        },
      };
    }),
    ok: all.every((p) => !cached(root, p)?.error),
  };
}

function defaultsStatus(show: boolean) {
  return `OpenCode model picker: ${show ? "xcsync and other providers" : "xcsync only"}`;
}

function changeDefaults(root: string, all: Profile[], show: boolean) {
  if (!all.length) throw new Problem("Run xcsync configure first.");
  apply(all, false);
  setOpenCodeDefaultsVisible(root, show);
  ui.log.success(`${defaultsStatus(show)}. Reopen /models in a few seconds.`);
}

function modelSources(root: string, all: Profile[], selected?: Profile) {
  return all.map((profile) => {
    const catalog = cached(root, profile);
    return {
      name: profile.name,
      ids: catalog?.ids ?? [],
      replies:
        !selected || selected.name === profile.name
          ? replyChecks(root, profile)
          : undefined,
      staleCatalog: Boolean(catalog?.error),
      error:
        catalog?.error ??
        (catalog ? undefined : "No cached catalog. Run xcsync sync."),
    };
  });
}

function terminalColumns() {
  const width = process.stdout.columns || Number(process.env.COLUMNS);
  return Number.isSafeInteger(width) && width > 0 ? width : 120;
}

function listModels(root: string, all: Profile[], json = false) {
  const sources = modelSources(root, all);
  const models = modelsByProvider(sources, json ? "name" : "providerCount");
  if (sources.some((source) => source.error)) process.exitCode = 1;
  if (json) {
    console.log(
      JSON.stringify(
        {
          version,
          models,
          providers: sources.map(({ name, ids, error, staleCatalog }) => ({
            name,
            count: ids.length,
            error: error ?? null,
            staleCatalog,
          })),
        },
        null,
        2,
      ),
    );
    return;
  }
  const columns = terminalColumns();
  if (models.length) {
    const shared = models.filter((model) => model.providerCount > 1).length;
    const summary = `${models.length} ${models.length === 1 ? "model" : "models"}  ·  ${all.length} ${all.length === 1 ? "provider" : "providers"}  ·  ${shared} shared`;
    console.log(styleText("bold", Bun.wrapAnsi(summary, columns)));
    console.log(modelTable(models, columns));
    console.log(replyLegend(columns));
  } else {
    console.log(Bun.wrapAnsi("No cached models. Run xcsync sync.", columns));
  }
  const issues = sources.filter((source) => source.error);
  if (issues.length) {
    console.log("");
    console.log(
      Bun.wrapAnsi(
        styleText(["yellow", "bold"], `Catalog issues (${issues.length})`),
        columns,
        { hard: true },
      ),
    );
    for (const source of issues) {
      const status = source.staleCatalog
        ? `  ${source.ids.length} cached models  stale catalog:`
        : "";
      const issue = `${styleText("yellow", "!")} ${source.name}${status} ${source.error}`;
      console.log(Bun.wrapAnsi(issue, columns, { hard: true }));
    }
  }
}

async function exportProvider(root: string, profile: Profile) {
  const accounts = await (await client()).credential.list();
  const apiKey = providerKey(profile, accounts);
  console.log(
    JSON.stringify(
      providerExport(
        profile,
        apiKey,
        cached(root, profile),
        toolChecks(root, profile),
      ),
      null,
      2,
    ),
  );
}

function listProviderModels(root: string, all: Profile[], profile: Profile) {
  const sources = modelSources(root, all, profile);
  const catalog = sources.find((source) => source.name === profile.name)!;
  if (!catalog.ids.length) throw new Problem("Run xcsync sync first.");
  const rows = providerModelRows(
    modelsByProvider(sources),
    profile.name,
    visible(profile, catalog.ids),
  );
  const enabled = rows.filter((row) => row.enabled);
  const disabled = rows.filter((row) => !row.enabled);
  const columns = terminalColumns();
  console.log(
    styleText(
      "bold",
      Bun.wrapAnsi(
        `${rows.length} ${rows.length === 1 ? "model" : "models"}  ·  Reply tests on ${profile.name}`,
        columns,
        { hard: true },
      ),
    ),
  );
  for (const [label, group] of [
    ["Enabled models", enabled],
    ["Available but not enabled", disabled],
  ] as const) {
    if (!group.length) continue;
    console.log("");
    console.log(
      styleText("bold", Bun.wrapAnsi(`${label} (${group.length})`, columns)),
    );
    console.log(modelTable(group, columns));
  }
  console.log(replyLegend(columns));
  if (catalog.error) {
    console.log("");
    console.log(
      Bun.wrapAnsi(
        `${styleText(["yellow", "bold"], "Catalog is stale")}  ${catalog.error}`,
        columns,
        { hard: true },
      ),
    );
  }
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
    list: "List all models",
    test: "Test model replies",
    inspect: "Inspect model details",
    verify: "Verify tool calling",
    override: "Override model capabilities",
    auto: "Change refresh interval",
    key: "Replace API key",
    remove: "Remove provider",
    back: "Back",
  });
  if (action === "back") return;
  if (action === "key") return connect(root, all, p);
  if (action === "list") return listProviderModels(root, all, p);
  if (action === "inspect" || action === "override")
    return inspectModel(root, all, p, action === "override");
  if (action === "test") return testModels(root, p);
  if (action === "verify") return verifyToolModels(root, p, all);
  if (action === "remove") {
    if (
      !(await confirm(
        `Remove ${p.name} and its saved key? This cannot be undone.`,
      ))
    )
      return;
    try {
      rememberBase(root, p.base, all);
    } catch (e) {
      ui.log.info(
        `Provider will be removed, but its API base URL could not be remembered: ${failure(e)}`,
      );
    }
    const c = await client();
    apply(all.filter((x) => x !== p));
    rmSync(join(root, "backup.json"), { force: true });
    rmSync(cacheFile(root, p), { force: true });
    rmSync(replyCheckFile(root, p), { force: true });
    rmSync(toolCheckFile(root, p), { force: true });
    const account = (await c.credential.list()).find(
      (a) => a.id === p.credential && a.integrationID === idFor(p.name),
    );
    if (account) await c.credential.remove({ credentialID: account.id });
  } else {
    if (action === "models") {
      const models = cached(root, p);
      if (!models) throw new Problem("Run xcsync sync first.");
      const selection = await selectModels(models, p);
      p.picks = selection.picks;
      p.modelRules = selection.modelRules;
    } else p.minutes = await interval();
    apply(all);
  }
  ui.log.success("OpenCode settings updated.");
}
async function loadDetails(root: string, p: Profile) {
  const progress = ui.spinner();
  progress.start("Reading model details from OpenCode");
  try {
    const details = await modelDetails(await client(), p, root);
    progress.stop(`${Object.keys(details).length} models on ${p.name}`);
    return details;
  } catch (e) {
    progress.stop("Could not load model details");
    throw e;
  }
}

async function overrideValue(
  field: keyof Metadata,
  current: Metadata,
  saved?: Metadata,
) {
  const message = labels[field];
  const auto = "Automatic detection";
  if (
    field === "tools" ||
    field === "reasoning" ||
    field === "temperature" ||
    field === "structuredOutput"
  ) {
    const choice = await choose(message, { auto, yes: "Yes", no: "No" });
    return choice === "auto" ? undefined : choice === "yes";
  }
  if (
    saved?.[field] !== undefined &&
    (await choose(message, { auto, edit: "Change override" })) === "auto"
  )
    return;
  if (field === "type") {
    return ask(
      ui.select({
        message,
        options: modelTypes.map((value) => ({ value, label: value })),
        initialValue: current.type,
      }),
    );
  }
  if (field === "input" || field === "output" || field === "efforts") {
    const choices = field === "efforts" ? efforts : modalities;
    return ask(
      ui.multiselect({
        message,
        required: true,
        options: choices.map((value) => ({ value, label: value })),
        initialValues: current[field]?.filter((item) => choices.includes(item)),
      }),
    );
  }
  const format =
    field === "released"
      ? "YYYY-MM-DD"
      : field === "family"
        ? "1 to 128 characters"
        : prices.has(field)
          ? "USD per million tokens, zero or higher"
          : "positive whole number";
  const raw = await ask(
    ui.text({
      message: `${message} (${format})`,
      validate: (value) =>
        parseSetting(field, value ?? "") === undefined
          ? `Enter a valid value (${format}).`
          : undefined,
    }),
  );
  return parseSetting(field, raw);
}

async function inspectModel(
  root: string,
  all: Profile[],
  p: Profile,
  edit: boolean,
) {
  const models = await loadDetails(root, p);
  const enabled = new Set(visible(p, Object.keys(models)));
  const id = await ask(
    ui.autocomplete({
      message: "Search models by name",
      options: Object.entries(models).map(([value, model]) => ({
        value,
        label: value,
        hint: [
          model.values.type,
          !enabled.has(value) && "disabled",
          p.overrides?.[value] && "overridden",
        ]
          .filter(Boolean)
          .join(", "),
      })),
    }),
  );
  const model = models[id]!;
  if (!edit) {
    ui.log.info(describeModel(model));
    ui.outro(
      "Capabilities are based on metadata and settings. Reply tests check text only.",
    );
    return;
  }
  const field = await ask(
    ui.select({
      message: "Choose a field to override or reset",
      options: fields.map((value) => ({
        value,
        label: labels[value],
        hint: [displayValue(value, model.values[value]), model.sources[value]]
          .filter(Boolean)
          .join(", "),
      })),
    }),
  );
  const value = await overrideValue(field, model.values, p.overrides?.[id]);
  if (value === undefined && p.overrides?.[id]?.[field] === undefined) {
    ui.log.info(`${labels[field]} already uses automatic detection.`);
    return;
  }
  setOverride(p, id, field, value);
  apply(all);
  ui.log.success(
    `Saved ${labels[field]} for ${id}. OpenCode will update in a few seconds.`,
  );
}
async function testModels(root: string, p: Profile) {
  const ids = textModelIDs(await loadDetails(root, p));
  if (!ids.length) {
    ui.log.info("No chat models on this provider accept and return text.");
    return;
  }
  const enabled = visible(p, ids);
  const scope = await choose(`Which models do you want to test on ${p.name}?`, {
    ...(enabled.length && enabled.length < ids.length
      ? { enabled: `Enabled models (${enabled.length})` }
      : {}),
    all: `All text chat models (${ids.length})`,
    some: "Choose models by name",
  });
  const models =
    scope === "some"
      ? await pickModels(ids)
      : scope === "enabled"
        ? enabled
        : ids;
  return runReplyChecks(root, { provider: p, models });
}

async function testRepliesByModel(root: string, all: Profile[]) {
  const catalogs = all.map((p) => ({ p, ids: cached(root, p)?.ids ?? [] }));
  if (!catalogs.some(({ ids }) => ids.length))
    throw new Problem("No cached models. Run xcsync sync.");

  const c = await client();
  const progress = ui.spinner();
  progress.start("Checking text support in OpenCode");
  const sources = await mapLimit(catalogs, 3, async ({ p, ids }) => {
    try {
      if (!ids.length) throw new Problem("No cached models. Run xcsync sync.");
      const details = await modelDetails(c, p, root);
      return { name: p.name, ids: textModelIDs(details, ids) };
    } catch (e) {
      return { name: p.name, ids: [], error: failure(e) };
    }
  });
  const models = modelsByProvider(sources, "providerCount");
  progress.stop(`Text chat models: ${models.length}`);
  for (const source of sources) {
    if (source.error) ui.log.warn(`${source.name} skipped: ${source.error}`);
  }
  if (!models.length) {
    ui.log.info("No available chat models accept and return text.");
    if (sources.some((source) => source.error)) process.exitCode = 1;
    return;
  }

  const model = await ask(
    ui.autocomplete({
      message: "Choose one model to test across providers",
      options: models.map((value) => ({
        value,
        label: value.name,
        hint: `${value.providerCount} ${value.providerCount === 1 ? "provider" : "providers"}: ${value.providers.join(", ")}`,
      })),
      filter: (query, { value }) =>
        value.name.toLowerCase().includes(query.toLowerCase()),
      validate: (value) => (!value ? "Choose a listed model." : undefined),
    }),
  );
  const byName = new Map(all.map((p) => [p.name, p]));
  return runReplyChecks(root, {
    model: model.name,
    providers: model.providers.map((name) => byName.get(name)!),
  });
}

async function runReplyChecks(
  root: string,
  scope:
    | { provider: Profile; models: string[] }
    | { model: string; providers: Profile[] },
) {
  const byModel = "model" in scope;
  const title = byModel ? scope.model : scope.provider.name;
  const checks = byModel
    ? scope.providers.map((p) => ({ p, id: scope.model }))
    : scope.models.map((id) => ({ p: scope.provider, id }));
  const prompt = byModel
    ? `Ask ${scope.model} to say hello through OpenCode on ${scope.providers.map((p) => p.name).join(", ")}`
    : "Ask each model to say hello through OpenCode";
  if (
    !(await confirm(
      `${prompt} (${checks.length} ${checks.length === 1 ? "request" : "requests"})? Provider charges may apply.`,
      false,
    ))
  )
    return;

  const c = await client();
  let providerID: string | undefined;
  let replied = 0;
  let skipped = 0;
  for (const [index, { p, id }] of checks.entries()) {
    if (providerID !== idFor(p.name)) {
      try {
        providerID = await testProvider(c.provider, p, root);
      } catch (e) {
        if (!byModel) throw e;
        ui.log.warn(`${p.name} skipped: ${failure(e)}`);
        skipped++;
        continue;
      }
    }
    const label = byModel ? p.name : id;
    const controller = new AbortController();
    const progress = ui.spinner({ onCancel: () => controller.abort() });
    progress.start(`Testing ${label} (${index + 1}/${checks.length})`);
    const result = await checkModel(c, providerID, id, controller.signal);
    if (progress.isCancelled) {
      process.exitCode = 130;
      return;
    }
    if (result.status === "replied") {
      replied++;
      progress.stop(
        `${label} replied (${result.elapsed} ms)  ${result.message}`,
      );
    } else {
      progress.error(`${label} failed (${result.elapsed} ms)  ${result.error}`);
    }
    saveReplyCheck(root, p, id, result.status);
  }
  const failed = checks.length - replied - skipped;
  ui.outro(
    `${title}  ${replied} replied, ${failed} failed${skipped ? `, ${skipped} skipped` : ""}.`,
  );
  if (failed || skipped) process.exitCode = 1;
}
async function verifyToolModels(root: string, p: Profile, all: Profile[]) {
  const ids = textModelIDs(await loadDetails(root, p));
  if (!ids.length) {
    ui.log.info("No chat models on this provider accept and return text.");
    return;
  }
  const enabled = visible(p, ids);
  const scope = await choose(
    `Which models do you want to verify on ${p.name}?`,
    {
      ...(enabled.length && enabled.length < ids.length
        ? { enabled: `Enabled models (${enabled.length})` }
        : {}),
      all: `All text chat models (${ids.length})`,
      some: "Choose models by name",
    },
  );
  const models =
    scope === "some"
      ? await pickModels(ids)
      : scope === "enabled"
        ? enabled
        : ids;
  if (
    !(await confirm(
      `Send one tool call and one follow-up request through OpenCode for each model (${models.length * 2} requests)? Provider charges may apply.`,
      false,
    ))
  )
    return;

  const c = await client();
  await testProvider(c.provider, p, root);
  let passed = 0;
  for (const [index, id] of models.entries()) {
    const progress = ui.spinner();
    progress.start(`Verifying tools for ${id} (${index + 1}/${models.length})`);
    const result = await checkToolCalling(p, id);
    saveToolCheck(root, p, id, result);
    if (result.status === "passed") {
      passed++;
      progress.stop(
        `${id} passed (${result.elapsed} ms)  tool call and round trip completed`,
      );
    } else {
      progress.error(
        `${id} failed (${result.elapsed} ms)  ${result.error ?? "Tool call did not complete."}`,
      );
    }
  }
  apply(all, false);
  ui.outro(`${p.name}  ${passed} passed, ${models.length - passed} failed.`);
  if (passed !== models.length) process.exitCode = 1;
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
  const options = process.argv.slice(3);
  const json = options.includes("--json");
  const exportName =
    command === "export"
      ? options.find((option) => !option.startsWith("--"))
      : undefined;
  if (["--version", "-v"].includes(command ?? ""))
    return console.log(`xcsync ${version}`);
  if (command === "claude") return claudeCommand(options);
  if (command === "defaults") {
    const [mode] = options;
    if (
      options.length > 1 ||
      (mode !== undefined && mode !== "hide" && mode !== "show")
    ) {
      process.exitCode = 2;
      return console.log("Usage: xcsync defaults [hide|show]");
    }
    const { root } = paths();
    if (!mode)
      return console.log(defaultsStatus(openCodeDefaultsVisible(root)));
    return changeDefaults(root, profiles(root), mode === "show");
  }
  if (
    command &&
    ![
      "configure",
      "export",
      "models",
      "providers",
      "replies",
      "restore",
      "sync",
      "status",
      "doctor",
      "uninstall",
    ].includes(command)
  ) {
    if (!["--help", "-h"].includes(command)) process.exitCode = 2;
    return console.log(
      `xcsync ${version}

Run xcsync for the wizard.
  claude      Run the Claude Desktop gateway
              Add configure to choose models; rotate-token changes its key
              Add effort [${claudeEfforts.join("|")}] to view or set the default
  providers   Choose models, test replies and manage providers
  replies     Check one model's replies across providers
  models      List cached models, last reply tests and providers
  sync        Fetch model lists and metadata
  defaults    Show the model picker setting. Use hide for xcsync only,
              or show to include other providers again
  status      Show picker setting, sync time, tool checks and errors
  configure   Add a provider
  export      Export provider settings and API key as JSON
  doctor      Diagnose OpenCode, plugin, service and model state
  restore     Restore previous selections, overrides and refresh intervals
  uninstall   Remove xcsync, its keys, plugin and local data
              Add --yes to skip the confirmation prompt

Add --json to doctor, export, models, status or sync for machine-readable output.`,
    );
  }
  const invalidOption = options.find(
    (option) =>
      option !== exportName &&
      option !== "--json" &&
      !(command === "uninstall" && option === "--yes"),
  );
  if (invalidOption) {
    process.exitCode = 2;
    return console.log(`Unknown option: ${invalidOption}`);
  }
  if (
    json &&
    !["doctor", "export", "models", "status", "sync"].includes(command ?? "")
  ) {
    process.exitCode = 2;
    return console.log("Usage: xcsync doctor|export|models|status|sync --json");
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
  if (command === "doctor") {
    const report = await runDoctor();
    if (json) console.log(JSON.stringify(report, null, 2));
    else printDoctor(report);
    if (!report.ok) process.exitCode = 1;
    return;
  }
  const { root, entry } = paths();
  if (command === "uninstall") {
    if (!skipUninstallConfirm && !process.stdin.isTTY)
      throw new Problem("Run xcsync uninstall in an interactive terminal.");
    return removeXcsync(root, entry, skipUninstallConfirm);
  }
  const all = profiles(root);
  if (command === "export" && !exportName && !process.stdin.isTTY) {
    process.exitCode = 2;
    return console.log("Usage: xcsync export <provider>");
  }
  if (command === "models") {
    if (!all.length)
      return json
        ? console.log(
            JSON.stringify({ version, models: [], providers: [] }, null, 2),
          )
        : console.log("No providers. Run xcsync configure.");
    return listModels(root, all, json);
  }
  if (command === "status") {
    const report = statusReport(root, all);
    if (json) {
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) process.exitCode = 1;
      return;
    }
    if (!all.length) return console.log("No providers. Run xcsync configure.");
    console.log(defaultsStatus(report.showOpenCodeDefaults));
    for (const provider of report.providers) {
      const checks = provider.toolChecks;
      console.log(
        `${provider.id}  ${provider.enabled} enabled  ${provider.refreshMinutes ? provider.refreshMinutes + " min" : "manual"}  ${provider.lastSync ? new Date(provider.lastSync).toLocaleString() : "never synced"}${checks.passed + checks.failed + checks.stale + checks.untested ? `  tools ${checks.passed} passed, ${checks.failed} failed, ${checks.stale} stale, ${checks.untested} untested` : ""}${provider.error ? "  stale catalog  " + provider.error : ""}`,
      );
    }
    if (!report.ok) process.exitCode = 1;
    return;
  }
  if (command !== "sync" && command !== "export" && !process.stdin.isTTY)
    throw new Problem(
      "Open an interactive terminal for the wizard. Run xcsync --help for commands.",
    );
  if (!command) intro();
  const showDefaults = !command && openCodeDefaultsVisible(root);
  const action =
    command ??
    (await choose(
      "Choose your next move",
      all.length
        ? {
            providers: "Manage providers",
            replies: "Reply check by model",
            models: "List models by provider",
            sync: "Sync models",
            defaults: showDefaults
              ? "Hide OpenCode defaults (xcsync only)"
              : "Show OpenCode default models",
            configure: "Add provider",
            export: "Export provider and API key",
            restore: "Restore preferences",
            claude: "Configure Claude Desktop gateway",
            exit: "Exit",
          }
        : {
            configure: "Begin OpenCode provider setup",
            claude: "Configure Claude Desktop gateway",
            exit: "Exit",
          },
    ));
  if (action === "exit") return;
  if (action === "configure") return connect(root, all);
  if (action === "claude")
    return configureStandaloneClaude(claudeGatewayRoot());
  if (!all.length) throw new Problem("Run xcsync configure first.");
  if (action === "defaults") return changeDefaults(root, all, !showDefaults);
  if (action === "export") {
    const profile = exportName
      ? all.find((provider) => provider.name === exportName)
      : await ask(
          ui.select({
            message: "Provider to export",
            options: all.map((provider) => ({
              value: provider,
              label: provider.name,
            })),
          }),
        );
    if (!profile)
      throw new Problem(
        `No provider named ${exportName}. Run xcsync providers to list providers.`,
      );
    return exportProvider(root, profile);
  }
  if (action === "sync") {
    apply(all, false);
    return sync(root, all, json);
  }
  if (action === "models") return listModels(root, all);
  if (action === "providers" || action === "replies") {
    apply(all, false);
    return action === "replies"
      ? testRepliesByModel(root, all)
      : manage(root, all);
  }
  const old = profiles(root, "backup.json");
  const changes = all.map((p) => {
    const before = old.find((o) => o.name === p.name);
    return before
      ? {
          ...p,
          minutes: before.minutes,
          picks: before.picks,
          modelRules: before.modelRules,
          overrides: before.overrides,
        }
      : p;
  });
  if (!old.length) throw new Problem("No saved preferences yet.");
  if (
    await confirm(
      "Restore previous model selections, overrides and refresh intervals?",
    )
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
