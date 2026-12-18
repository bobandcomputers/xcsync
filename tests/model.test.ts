import { expect, test } from "bun:test";
import { Model, Provider } from "@opencode/plugin";
import { indexCatalog, modelInfo, resolveModel } from "../src/opencode/model";
import { supportsTextReply } from "../src/metadata";
import { describeModel, parseSetting } from "../src/model-details";

const team = Provider.ID.make("xcsync-team");
function template(id: string, provider = "openai"): Model.Info {
  return {
    ...Model.Info.default(Provider.ID.make(provider), Model.ID.make(id)),
    family: Model.Family.make("test-family"),
    capabilities: {
      tools: false,
      input: ["text"],
      output: ["text"],
      temperature: false,
    },
    limit: { context: 64000, output: 8192 },
    time: { released: 1700000000000 },
    variants: [
      {
        id: Model.VariantID.make("high"),
        settings: { reasoningEffort: "high" },
      },
    ],
    headers: { Authorization: "private" },
    settings: { baseURL: "https://wrong.example" },
  };
}

test("recognized aliases inherit model properties without changing the request ID or route", () => {
  const catalog = [
    template("gpt-6.3-astra"),
    template("claude-opus-5-5", "anthropic"),
    template("gpt-6-luna"),
  ];
  for (const id of [
    "openai/gpt-6.3-astra",
    "openai/gpt-6.3-astra-free",
    "anthropic/claude-opus-5.5",
    "devora-01/openai/gpt-6-luna",
  ]) {
    const model = modelInfo(team, id, catalog);
    expect(model).toMatchObject({
      providerID: team,
      id,
      modelID: id,
      family: "test-family",
      capabilities: { tools: false, input: ["text"], temperature: false },
      limit: { context: 64000, output: 8192 },
      time: { released: 1700000000000 },
      variants: [{ id: "high", settings: { reasoningEffort: "high" } }],
    });
    expect(model.headers).toBeUndefined();
    expect(model.settings).toBeUndefined();
  }
  for (const id of [
    "private/gpt-6-luna",
    "openai/gpt-6-luna-preview",
    "openai/claude-opus-5.5",
    "lab-free",
  ]) {
    expect(modelInfo(team, id, [...catalog, template("lab")]).variants).toEqual(
      [],
    );
  }
});

test("each field retains its source, with overrides above provider and exact above alias", () => {
  const id = "openai/gpt-6-luna";
  const catalog = indexCatalog([
    template("gpt-6-luna"),
    {
      ...template(id, "router"),
      family: Model.Family.make("exact"),
      variants: [],
    },
  ]);
  const { info, details } = resolveModel(
    team,
    id,
    catalog,
    {
      tools: true,
      input: ["text", "image"],
      maxOutput: 4096,
      efforts: ["low", "medium"],
      inputPrice: 0,
      outputPrice: 0.5,
      structuredOutput: true,
    },
    { tools: false, context: 32000 },
  );
  expect(info).toMatchObject({
    family: "exact",
    limit: { context: 32000, output: 4096 },
    capabilities: {
      tools: false,
      input: ["text", "image"],
      temperature: false,
    },
    variants: [
      { id: "low", settings: { reasoningEffort: "low" } },
      { id: "medium", settings: { reasoningEffort: "medium" } },
    ],
    cost: [{ input: 0, output: 0.5, cache: { read: 0, write: 0 } }],
  });
  expect(details.values).toMatchObject({
    structuredOutput: true,
    reasoning: true,
  });
  expect(details.sources).toMatchObject({
    tools: "override",
    context: "override",
    input: "provider",
    maxOutput: "provider",
    family: "exact",
    temperature: "exact",
    efforts: "provider",
  });
  const alias = resolveModel(team, id + "-free", catalog, { reasoning: false });
  expect(alias.details.sources.tools).toBe("alias");
  expect(alias.info.variants).toEqual([]);
  expect(alias.info.cost).toEqual([]);
  const unknown = resolveModel(team, "unknown", catalog);
  expect(unknown.details.sources.tools).toBe("default");
  expect(unknown.details.values.reasoning).toBeUndefined();
});

test("classifies output models without mistaking vision or coding for image generation", () => {
  for (const [id, type] of [
    ["gpt-image-1", "image"],
    ["google/gemini-3-pro-image", "image"],
    ["google/gemini-nano-banana-2.1", "image"],
    ["microsoft/mai-image-2.6-flash", "image"],
    ["sora-2", "video"],
    ["text-embedding-3-small", "embedding"],
    ["tts-1", "audio"],
    ["whisper-1", "transcription"],
  ] as const) {
    const result = resolveModel(team, id, new Map());
    expect(result.info.type).toBe(type);
    expect(result.info.capabilities.tools).toBe(false);
    expect(result.details.sources.type).toBe("inferred");
    expect(supportsTextReply(result.details.values)).toBe(false);
  }
  const text = modelInfo(team, "image-aware-coder", [], {
    input: ["text", "image"],
  });
  expect(text.type).toBe("chat");
  expect(text.capabilities.tools).toBe(true);
  expect(supportsTextReply({ type: "chat", ...text.capabilities })).toBe(true);
  expect(
    supportsTextReply({ type: "chat", input: ["audio"], output: ["text"] }),
  ).toBe(false);
  const image = modelInfo(team, "generic", [template("generic")], {
    output: ["image"],
  });
  expect(image).toMatchObject({
    type: "image",
    capabilities: { tools: false, output: ["image"] },
    variants: [],
  });
  expect(
    modelInfo(team, "whisper-1", [], {}, { type: "chat" }).capabilities.tools,
  ).toBe(true);
});

test("inferring missing modalities keeps the original type source and explicit settings", () => {
  const typed = resolveModel(team, "named", new Map(), { type: "image" });
  expect(typed.details.sources).toMatchObject({
    type: "provider",
    output: "inferred",
    tools: "inferred",
  });
  expect(typed.info.capabilities.output).toEqual(["image"]);
  const changed = resolveModel(
    team,
    "named",
    new Map(),
    { type: "chat" },
    { type: "video", tools: true },
  );
  expect(changed.details.sources.type).toBe("override");
  expect(changed.info.capabilities).toMatchObject({
    output: ["video"],
    tools: true,
  });
  const editor = template("image-editor");
  const catalog = indexCatalog([
    {
      ...editor,
      capabilities: {
        ...editor.capabilities,
        input: ["image"],
        output: ["image"],
      },
    },
  ]);
  const resolved = resolveModel(team, "image-editor", catalog);
  expect(resolved.info.capabilities.input).toEqual(["image"]);
  expect(resolved.details.sources.output).toBe("exact");
});

test("inspection identifies both templates when an alias fills gaps in an exact match", () => {
  const id = "openai/gpt-6-luna";
  const catalog = indexCatalog([
    template("gpt-6-luna"),
    { ...template(id, "router"), variants: [] },
  ]);
  const { details } = resolveModel(
    team,
    id,
    catalog,
    { tools: false, inputPrice: 0 },
    { context: 10000 },
  );
  const display = describeModel(details);
  expect(display).toContain("Tool calling: no (provider)");
  expect(display).toContain("Context window: 10000 (override)");
  expect(display).toContain("Reasoning efforts: high (alias");
  expect(display).toContain("Temperature: no (exact");
  expect(display).toContain("exact match: router/openai/gpt-6-luna");
  expect(display).toContain("alias match: openai/gpt-6-luna");
  expect(display).toContain("Structured output: unknown");
  expect(display).toContain("Input price: $0");
  expect(display).not.toContain("private");
});

test("override inputs distinguish free pricing from invalid limits, dates and prices", () => {
  expect(parseSetting("inputPrice", "0")).toBe(0);
  expect(parseSetting("cacheWrite", "0.00015")).toBe(0.00015);
  expect(parseSetting("released", "2024-02-29")).toBe(Date.UTC(2024, 1, 29));
  expect(parseSetting("released", "2025-02-29")).toBeUndefined();
  expect(parseSetting("maxInput", "8192")).toBe(8192);
  for (const number of ["0", "1.5", "1e6", "NaN", "9007199254740992"])
    expect(parseSetting("context", number)).toBeUndefined();
  for (const number of ["", "-1", "Infinity", "1e999"])
    expect(parseSetting("outputPrice", number)).toBeUndefined();
});

test("xcsync reuses matching OpenCode effort variants and tool capability", () => {
  const variantID = Model.VariantID.make("high");
  const source = {
    ...Model.Info.default(
      Provider.ID.make("openai"),
      Model.ID.make("gpt-6.3-astra"),
    ),
    capabilities: {
      ...Model.Capabilities.default(),
      tools: false,
    },
    variants: [
      {
        id: variantID,
        settings: { reasoningEffort: "high" },
        headers: { "x-source-provider": "unused" },
        body: { sourceOnly: true },
      },
    ],
  };

  const result = modelInfo(Provider.ID.make("xcsync-team"), "gpt-6.3-astra", [
    source,
  ]);

  expect(result.variants).toEqual([
    {
      id: variantID,
      settings: { reasoningEffort: "high" },
    },
  ]);
  expect(result.capabilities.tools).toBe(false);
  expect(String(result.providerID)).toBe("xcsync-team");
});

test("unmatched models keep OpenCode defaults and ignore xcsync templates", () => {
  const template = {
    ...Model.Info.default(
      Provider.ID.make("xcsync-other"),
      Model.ID.make("unmatched"),
    ),
    variants: [{ id: Model.VariantID.make("high") }],
  };

  const result = modelInfo(Provider.ID.make("xcsync-team"), "unmatched", [
    template,
  ]);

  expect(result.variants).toEqual([]);
  expect(result.capabilities.tools).toBe(true);
});
