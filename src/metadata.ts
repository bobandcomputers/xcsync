export const modelTypes = [
  "chat",
  "image",
  "video",
  "embedding",
  "audio",
  "transcription",
  "realtime",
  "decision",
] as const;
export type ModelType = (typeof modelTypes)[number];
export const modalities = [
  "text",
  "image",
  "audio",
  "video",
  "pdf",
  "embedding",
];
export const claudeEfforts = ["low", "medium", "high", "xhigh", "max"] as const;
export const efforts = ["none", "minimal", ...claudeEfforts];

export type Metadata = {
  type?: ModelType;
  tools?: boolean;
  temperature?: boolean;
  reasoning?: boolean;
  structuredOutput?: boolean;
  efforts?: string[];
  input?: string[];
  output?: string[];
  context?: number;
  maxInput?: number;
  maxOutput?: number;
  family?: string;
  released?: number;
  inputPrice?: number;
  outputPrice?: number;
  cacheRead?: number;
  cacheWrite?: number;
};

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function flag(...values: unknown[]) {
  return values.find((v): v is boolean => typeof v === "boolean");
}

function tokens(...values: unknown[]) {
  return values.find(
    (v): v is number =>
      typeof v === "number" && Number.isSafeInteger(v) && v > 0,
  );
}

function list(value: unknown, choices: string[]) {
  if (!Array.isArray(value)) return;
  const valid = [
    ...new Set(value.filter((v): v is string => choices.includes(v))),
  ];
  return valid.length ? valid : undefined;
}

function price(value: unknown, scale = 1) {
  if (typeof value === "string" && /^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value))
    value = Number(value);
  if (typeof value === "number" && value >= 0 && Number.isFinite(value * scale))
    return value * scale;
}

export function releaseTime(value: unknown) {
  if (typeof value === "string" && /^\d{4}-\d\d-\d\d(?:T.*)?$/.test(value))
    value = Date.parse(value);
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0)
    return;
  const ms = value < 1e11 ? value * 1000 : value;
  return ms <= 253402300799999 ? ms : undefined;
}

function modelType(value: unknown): ModelType | undefined {
  if (typeof value !== "string") return;
  switch (value.toLowerCase()) {
    case "llm":
    case "text":
    case "coding":
    case "completion":
      return "chat";
    case "speech":
    case "tts":
    case "text-to-speech":
      return "audio";
    case "stt":
    case "speech-to-text":
      return "transcription";
    case "embeddings":
      return "embedding";
    case "image-generation":
      return "image";
    case "video-generation":
      return "video";
    default:
      return modelTypes.find((type) => type === value.toLowerCase());
  }
}

export function outputType(output?: readonly string[]): ModelType | undefined {
  if (output?.length !== 1) return;
  const mode = output[0];
  if (
    mode === "embedding" ||
    mode === "image" ||
    mode === "video" ||
    mode === "audio"
  )
    return mode;
}

export function inferType(id: string): ModelType | undefined {
  const name = id
    .split("/")
    .pop()!
    .toLowerCase()
    .replace(/[-:]free$/, "");
  if (/(?:^|[-_])(?:embed(?:ding)?s?|bge|e5)(?:[-_.]|$)/.test(name))
    return "embedding";
  if (
    /(?:^|-)(?:whisper|transcribe|transcription|stt|speech-to-text)(?:-|$)/.test(
      name,
    )
  )
    return "transcription";
  if (/(?:^|-)realtime(?:-|$)/.test(name)) return "realtime";
  if (/(?:^|-)(?:tts|audio|text-to-speech)(?:-|$)/.test(name)) return "audio";
  if (
    /^(?:sora|veo|kling|text-to-video)(?:[-.]|$)|-video(?:-generation)?$/.test(
      name,
    )
  )
    return "video";
  if (
    /^(?:gpt-image|dall-e|imagen|flux|stable-diffusion|mai-image|text-to-image)(?:[-.]|$)|(?:^|-)nano-banana(?:-|$)|-image(?:-generation|-preview)?$/.test(
      name,
    )
  )
    return "image";
}

export function supportsTextReply(model: {
  type?: string;
  input?: readonly string[];
  output?: readonly string[];
}) {
  return (
    model.type === "chat" &&
    model.input?.includes("text") === true &&
    model.output?.includes("text") === true
  );
}

export function metadata(value: unknown): Metadata {
  const m = record(value);
  const caps = record(m.capabilities);
  const architecture = record(m.architecture);
  const modes = record(m.modalities);
  const limit = record(m.limit);
  const top = record(m.top_provider);
  const cost = record(m.cost);
  const pricing = record(m.pricing);
  const params = m.supported_parameters;
  const supports = (...names: string[]) =>
    Array.isArray(params) && names.some((name) => params.includes(name))
      ? true
      : undefined;
  const vision = flag(caps.vision, m.vision, m.supports_vision);
  const input = list(
    caps.input ??
      m.input ??
      modes.input ??
      m.input_modalities ??
      architecture.input_modalities,
    modalities,
  );
  const fields: Metadata = {
    type: modelType(m.type ?? m.model_type),
    tools: flag(
      caps.tools,
      caps.tool_call,
      caps.tool_calling,
      m.tools,
      m.tool_call,
      m.tool_calling,
      m.supports_tools,
      m.supports_tool_calling,
      m.supports_function_calling,
      supports("tools", "tool_choice"),
    ),
    temperature: flag(caps.temperature, m.temperature, supports("temperature")),
    reasoning: flag(
      caps.reasoning,
      m.reasoning,
      m.supports_reasoning,
      supports("reasoning", "reasoning_effort"),
    ),
    structuredOutput: flag(
      caps.structured_output,
      m.structuredOutput,
      m.structured_output,
      m.supports_structured_output,
      supports("structured_outputs", "response_format"),
    ),
    efforts: list(
      m.efforts ??
        m.reasoning_efforts ??
        m.supported_reasoning_efforts ??
        caps.reasoning_efforts,
      efforts,
    ),
    input:
      vision === undefined
        ? input
        : [
            ...(input ?? ["text"]).filter((v) => v !== "image"),
            ...(vision ? ["image"] : []),
          ],
    output: list(
      caps.output ??
        m.output ??
        modes.output ??
        m.output_modalities ??
        architecture.output_modalities,
      modalities,
    ),
    context: tokens(
      m.context,
      m.context_length,
      m.context_window,
      limit.context,
      top.context_length,
    ),
    maxInput: tokens(m.maxInput, m.max_input_tokens, limit.input),
    maxOutput: tokens(
      m.maxOutput,
      m.max_output_tokens,
      m.max_completion_tokens,
      limit.output,
      top.max_completion_tokens,
    ),
    family:
      typeof m.family === "string" &&
      m.family.length <= 128 &&
      !/[\p{C}\p{Zl}\p{Zp}]/u.test(m.family)
        ? m.family.trim() || undefined
        : undefined,
    released: releaseTime(m.released ?? m.release_date ?? m.created),
    inputPrice: price(m.inputPrice ?? cost.input) ?? price(pricing.prompt, 1e6),
    outputPrice:
      price(m.outputPrice ?? cost.output) ?? price(pricing.completion, 1e6),
    cacheRead:
      price(m.cacheRead ?? cost.cache_read) ??
      price(pricing.input_cache_read, 1e6),
    cacheWrite:
      price(m.cacheWrite ?? cost.cache_write) ??
      price(pricing.input_cache_write, 1e6),
  };
  return Object.fromEntries(
    Object.entries(fields).filter(([, v]) => v !== undefined),
  );
}
