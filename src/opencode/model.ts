import { Model } from "@opencode/plugin";
import { inferType, metadata, outputType, type Metadata } from "../metadata";
import type { ToolCheck } from "../state";

type Source =
  | "override"
  | "verified"
  | "provider"
  | "exact"
  | "alias"
  | "default"
  | "inferred";
export type ModelDetails = {
  values: Metadata;
  sources: Partial<Record<keyof Metadata, Source>>;
  matches: { exact?: string; alias?: string };
  verification?: ToolCheck;
};

const families = new Map<string, RegExp>([
  ["openai", /^(?:gpt-|chatgpt-|codex-|o\d)/],
  ["anthropic", /^claude-/],
  ["google", /^(?:gemini-|gemma-)/],
  ["deepseek", /^deepseek-/],
  ["xai", /^grok-/],
  ["z-ai", /^glm-/],
  ["zai", /^glm-/],
  ["moonshotai", /^kimi-/],
  ["qwen", /^qwen/],
  ["mistralai", /^(?:mistral-|codestral-|devstral-)/],
]);

function aliases(raw: string) {
  const parts = raw.split("/");
  const name = parts.pop()!;
  const vendor = parts.pop();
  if (
    vendor !== undefined
      ? !families.get(vendor)?.test(name)
      : !Array.from(families.values()).some((pattern) => pattern.test(name))
  )
    return [];
  const base = name.replace(/[-:]free$/, "");
  const versions = [name, base];
  if (base.startsWith("claude-")) {
    versions.push(base.replace(/(\d)\.(\d+)(?=-|$)/, "$1-$2"));
    versions.push(base.replace(/(\d)-(\d{1,2})(?=-|$)/, "$1.$2"));
  }
  const ids = new Set(
    versions.flatMap((id) => (vendor ? [`${vendor}/${id}`, id] : [id])),
  );
  ids.delete(raw);
  return ids;
}

export function indexCatalog(models: readonly Model.Info[]) {
  const index = new Map<string, Model.Info>();
  for (const model of models) {
    if (model.providerID.startsWith("xcsync-")) continue;
    for (const key of [model.id, model.modelID]) {
      const previous = index.get(key);
      if (
        !previous ||
        (model.variants.length &&
          (!previous.variants.length ||
            (model.modelID === key && previous.modelID !== key)))
      )
        index.set(key, model);
    }
  }
  return index;
}

function aliasMatch(raw: string, index: ReadonlyMap<string, Model.Info>) {
  for (const alias of aliases(raw)) {
    const candidate = index.get(alias);
    if (candidate) return candidate;
  }
}

function catalogFields(model: Model.Info): Metadata {
  const fields = metadata({
    type: model.type,
    family: model.family,
    capabilities: model.capabilities,
    limit: model.limit,
    released: model.time.released,
  });
  if (model.variants.length) {
    fields.efforts = model.variants.map((variant) => variant.id);
    fields.reasoning = true;
  }
  return fields;
}

export function resolveModel(
  providerID: Model.Info["providerID"],
  raw: string,
  catalog: ReadonlyMap<string, Model.Info>,
  provider: Metadata = {},
  overrides: Metadata = {},
  verification?: ToolCheck,
): { info: Model.Info; details: ModelDetails } {
  const id = Model.ID.make(raw);
  const fallback = Model.Info.default(providerID, id);
  const exact = catalog.get(raw);
  const alias = aliasMatch(raw, catalog);
  const values: Metadata = {};
  const sources: ModelDetails["sources"] = {};
  function merge(fields: Metadata, origin: Source) {
    Object.assign(values, fields);
    for (const field of Object.keys(fields) as (keyof Metadata)[]) {
      sources[field] = origin;
    }
  }
  function apply(fields: Metadata, origin: Source) {
    merge(fields, origin);
    if (fields.efforts && fields.reasoning === undefined) {
      merge({ reasoning: true }, origin);
    }
    const inferred = outputType(fields.output);
    if (inferred && !fields.type) merge({ type: inferred }, "inferred");
  }
  merge({ ...catalogFields(fallback), type: "chat" }, "default");
  const inferred = inferType(raw);
  if (inferred) merge({ type: inferred }, "inferred");
  if (alias) apply(catalogFields(alias), "alias");
  if (exact) apply(catalogFields(exact), "exact");
  apply(provider, "provider");
  if (verification?.status === "passed" && !verification.stale)
    apply({ tools: true }, "verified");
  apply(overrides, "override");

  const kind = values.type!;
  if (kind !== "chat") {
    const supplied = (field: keyof Metadata) =>
      sources[field] === "override" ||
      sources[field] === "provider" ||
      sources[field] === "verified";
    const fromChat = (field: "input" | "output") => {
      if (supplied(field)) return false;
      const model = sources[field] === "alias" ? alias : exact;
      return (
        !model || (model.type ?? outputType(model.capabilities.output)) !== kind
      );
    };
    if (!supplied("tools") && values.tools) merge({ tools: false }, "inferred");
    if (!supplied("reasoning")) merge({ reasoning: false }, "inferred");
    const audioInput = kind === "transcription" || kind === "realtime";
    const textOutput = kind === "transcription" || kind === "decision";
    if (fromChat("input"))
      merge({ input: [audioInput ? "audio" : "text"] }, "inferred");
    if (fromChat("output")) {
      const mode = kind === "realtime" ? "audio" : kind;
      merge({ output: [textOutput ? "text" : mode] }, "inferred");
    }
  }
  if (values.reasoning === false) {
    values.efforts = [];
    sources.efforts = sources.reasoning;
  }
  const inherited =
    sources.efforts === "exact"
      ? exact
      : sources.efforts === "alias"
        ? alias
        : undefined;
  const variants: Model.Variant[] = inherited
    ? inherited.variants.map(({ id, settings }) => ({
        id,
        ...(settings ? { settings: { ...settings } } : {}),
      }))
    : (values.efforts ?? []).map((reasoningEffort) => ({
        id: Model.VariantID.make(reasoningEffort),
        settings: { reasoningEffort },
      }));
  const info: Model.Info = {
    ...fallback,
    type: values.type,
    ...(values.family && { family: Model.Family.make(values.family) }),
    limit: {
      context: values.context!,
      output: values.maxOutput!,
      ...(values.maxInput && { input: values.maxInput }),
    },
    time: { released: values.released ?? 0 },
    capabilities: {
      tools: values.tools!,
      input: values.input!,
      output: values.output!,
      ...(values.temperature !== undefined && {
        temperature: values.temperature,
      }),
    },
    variants,
    cost:
      values.inputPrice !== undefined && values.outputPrice !== undefined
        ? [
            Model.Cost.make({
              input: values.inputPrice as Model.Cost["input"],
              output: values.outputPrice as Model.Cost["output"],
              cache: {
                read: (values.cacheRead ?? 0) as Model.Cost["input"],
                write: (values.cacheWrite ?? 0) as Model.Cost["input"],
              },
            }),
          ]
        : [],
  };
  const matches = {
    ...(exact && { exact: `${exact.providerID}/${exact.id}` }),
    ...(alias && { alias: `${alias.providerID}/${alias.id}` }),
  };
  return { info, details: { values, sources, matches, verification } };
}

export function modelInfo(
  providerID: Model.Info["providerID"],
  raw: string,
  catalog: readonly Model.Info[],
  provider?: Metadata,
  overrides?: Metadata,
  verification?: ToolCheck,
): Model.Info {
  return resolveModel(
    providerID,
    raw,
    indexCatalog(catalog),
    provider,
    overrides,
    verification,
  ).info;
}
