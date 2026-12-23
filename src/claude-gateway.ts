import { randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { claudeEfforts, efforts, record } from "./metadata";
import { Problem, type RequestProtocol } from "./discovery";
import { write, type Profile } from "./state";

export type ClaudeEffort = (typeof claudeEfforts)[number];
type ReasoningEffort = ClaudeEffort | "none" | "minimal";
const initialEffort = "max";

export function isClaudeEffort(value: unknown): value is ClaudeEffort {
  return claudeEfforts.some((level) => level === value);
}

export type ClaudeGatewaySettings = {
  version: 1;
  port: number;
  token: string;
  profile: string;
  models: string[];
  defaultEffort: ClaudeEffort;
  modelMasks?: Record<string, string>;
  base?: string;
  protocol?: RequestProtocol;
  apiKey?: string;
};

export const claudeModelMasks = [
  "claude-sonnet-5",
  "claude-opus-5",
  "claude-haiku-5",
  "claude-sonnet-4-5",
  "claude-opus-4-5",
  "claude-haiku-4-5",
  "claude-sonnet-4",
  "claude-opus-4",
  "claude-haiku-4",
] as const;

export type ClaudeRoute = {
  profile: Pick<Profile, "name" | "base" | "protocol">;
  apiKey: string;
  id: string;
  upstreamID: string;
  defaultEffort?: ClaudeEffort;
};
type GatewayFetch = (
  input: string | Request | URL,
  init?: RequestInit,
) => Promise<Response>;

const configFile = (root: string) => join(root, "claude-gateway.json");
const defaultPort = 43183;

export function claudeGatewayRoot(env = process.env) {
  const home = env.USERPROFILE || env.HOME || process.cwd();
  return join(
    env.XDG_CONFIG_HOME ||
      (process.platform === "win32" ? env.APPDATA : join(home, ".config")) ||
      join(home, ".config"),
    "xcsync",
  );
}

export function newClaudeGatewaySettings(
  profile: string,
  models: string[],
  previous?: ClaudeGatewaySettings,
  connection?: {
    base: string;
    protocol: RequestProtocol;
    apiKey: string;
  },
  modelMasks?: Record<string, string>,
): ClaudeGatewaySettings {
  const masks = modelMasks ?? previous?.modelMasks;
  return {
    version: 1,
    port: previous?.port ?? defaultPort,
    token: previous?.token ?? randomBytes(32).toString("base64url"),
    profile,
    models: [...new Set(models)],
    defaultEffort: previous?.defaultEffort ?? initialEffort,
    ...(masks && { modelMasks: { ...masks } }),
    ...(connection ??
      (previous?.base && previous.protocol && previous.apiKey
        ? {
            base: previous.base,
            protocol: previous.protocol,
            apiKey: previous.apiKey,
          }
        : {})),
  };
}

export function saveClaudeGatewaySettings(
  root: string,
  settings: ClaudeGatewaySettings,
) {
  write(configFile(root), JSON.stringify(settings, null, 2));
}

export function claudeGatewaySettings(
  root: string,
): ClaudeGatewaySettings | undefined {
  let saved: Record<string, unknown>;
  try {
    saved = record(JSON.parse(readFileSync(configFile(root), "utf8")));
  } catch (error) {
    if (record(error).code === "ENOENT") return;
    throw new Problem(
      `Cannot read Claude Desktop gateway settings at ${configFile(root)}.`,
    );
  }
  const defaultEffort =
    saved.defaultEffort === undefined ? initialEffort : saved.defaultEffort;
  if (!isClaudeEffort(defaultEffort))
    throw new Problem(
      `Invalid defaultEffort in ${configFile(root)}. Choose ${claudeEfforts.join(", ")}.`,
    );
  if (
    saved.version !== 1 ||
    !Number.isInteger(saved.port) ||
    Number(saved.port) < 1024 ||
    Number(saved.port) > 65535 ||
    typeof saved.token !== "string" ||
    !/^[A-Za-z0-9_-]{40,64}$/.test(saved.token) ||
    typeof saved.profile !== "string" ||
    !Array.isArray(saved.models) ||
    !saved.models.length ||
    !saved.models.every((id) => typeof id === "string" && id.length > 0) ||
    (saved.modelMasks !== undefined &&
      (typeof saved.modelMasks !== "object" ||
        saved.modelMasks === null ||
        Array.isArray(saved.modelMasks) ||
        !Object.entries(saved.modelMasks).every(
          ([id, mask]) =>
            typeof id === "string" &&
            typeof mask === "string" &&
            claudeModelMasks.includes(
              mask as (typeof claudeModelMasks)[number],
            ),
        ))) ||
    (saved.base !== undefined &&
      (typeof saved.base !== "string" ||
        typeof saved.protocol !== "string" ||
        !["chat", "responses", "anthropic"].includes(saved.protocol) ||
        typeof saved.apiKey !== "string" ||
        !saved.apiKey.length))
  )
    throw new Problem(
      `Cannot read Claude Desktop gateway settings at ${configFile(root)}.`,
    );
  return {
    version: 1,
    port: Number(saved.port),
    token: saved.token,
    profile: saved.profile,
    models: [...new Set(saved.models as string[])],
    defaultEffort,
    ...(saved.modelMasks && {
      modelMasks: { ...record(saved.modelMasks) } as Record<string, string>,
    }),
    ...(typeof saved.base === "string" && {
      base: saved.base,
      protocol: saved.protocol as RequestProtocol,
      apiKey: saved.apiKey as string,
    }),
  };
}

export function rotateClaudeGatewayToken(
  root: string,
  settings: ClaudeGatewaySettings,
) {
  const next = { ...settings, token: randomBytes(32).toString("base64url") };
  saveClaudeGatewaySettings(root, next);
  return next;
}

function failure(status: number, type: string, message: string) {
  return Response.json({ type: "error", error: { type, message } }, { status });
}

function authorized(request: Request, token: string) {
  const header = request.headers.get("authorization") ?? "";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(supplied);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function claudeModels(routes: readonly ClaudeRoute[]) {
  return {
    data: routes.map((route) => {
      return {
        type: "model",
        id: route.id,
      };
    }),
    has_more: false,
  };
}

export function claudeRouteID(modelID: string, mask?: string) {
  if (mask) return mask;
  const name = modelID.slice(modelID.lastIndexOf("/") + 1);
  if (/^claude-(?:opus|sonnet|haiku|\d)/i.test(name))
    return modelID.toLowerCase().startsWith("anthropic/")
      ? `anthropic/${name}`
      : name;
  return `claude-sonnet-5-${modelID.replaceAll("/", "-")}`;
}

function textContent(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return JSON.stringify(value ?? "");
  return value
    .map((part) => {
      const item = record(part);
      if (item.type === "text" && typeof item.text === "string")
        return item.text;
      if (item.type === "image") return "[image]";
      return "";
    })
    .join("");
}

function openAIContent(value: unknown) {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return textContent(value);
  const parts: Record<string, unknown>[] = [];
  for (const part of value) {
    const item = record(part);
    if (item.type === "text" && typeof item.text === "string") {
      parts.push({ type: "text", text: item.text });
      continue;
    }
    if (item.type === "image") {
      const source = record(item.source);
      const url =
        source.type === "url" && typeof source.url === "string"
          ? source.url
          : source.type === "base64" &&
              typeof source.media_type === "string" &&
              typeof source.data === "string"
            ? `data:${source.media_type};base64,${source.data}`
            : undefined;
      if (url) parts.push({ type: "image_url", image_url: { url } });
    }
  }
  return parts;
}

function messagesForOpenAI(body: Record<string, unknown>) {
  const messages: Record<string, unknown>[] = [];
  if (body.system !== undefined)
    messages.push({ role: "system", content: openAIContent(body.system) });
  for (const raw of Array.isArray(body.messages) ? body.messages : []) {
    const message = record(raw);
    const role = message.role === "assistant" ? "assistant" : "user";
    const blocks = Array.isArray(message.content)
      ? message.content
      : [message.content];
    const content: Record<string, unknown>[] = [];
    const calls: Record<string, unknown>[] = [];
    let reasoning = "";
    for (const rawBlock of blocks) {
      if (typeof rawBlock === "string") {
        content.push({ type: "text", text: rawBlock });
        continue;
      }
      const block = record(rawBlock);
      if (block.type === "tool_result") {
        messages.push({
          role: "tool",
          tool_call_id: block.tool_use_id,
          content: textContent(block.content),
        });
      } else if (block.type === "tool_use") {
        calls.push({
          id: block.id,
          type: "function",
          function: {
            name: block.name,
            arguments: JSON.stringify(block.input ?? {}),
          },
        });
      } else if (block.type === "text" && typeof block.text === "string") {
        content.push({ type: "text", text: block.text });
      } else if (
        block.type === "thinking" &&
        typeof block.thinking === "string"
      ) {
        reasoning += block.thinking;
      } else if (block.type === "image") {
        const image = openAIContent([block]);
        if (Array.isArray(image)) content.push(...image);
      }
    }
    if (content.length || calls.length || reasoning)
      messages.push({
        role,
        ...(content.length && {
          content:
            content.length === 1 && content[0]?.type === "text"
              ? content[0].text
              : content,
        }),
        ...(reasoning && { reasoning_content: reasoning }),
        ...(calls.length && { tool_calls: calls }),
      });
  }
  return messages;
}

function thinkingBudget(value: unknown) {
  const thinking = record(value);
  if (thinking.type !== "enabled") return;
  const budget = Number(thinking.budget_tokens);
  return Number.isSafeInteger(budget) && budget > 0 ? budget : undefined;
}

function reasoningEffort(budget: number): ClaudeEffort {
  return budget >= 32768
    ? "xhigh"
    : budget >= 8192
      ? "high"
      : budget >= 2048
        ? "medium"
        : "low";
}

function effortValue(value: unknown): ReasoningEffort | undefined {
  return typeof value === "string" && efforts.some((effort) => effort === value)
    ? (value as ReasoningEffort)
    : undefined;
}

function requestedEffort(
  body: Record<string, unknown>,
  defaultEffort: ClaudeEffort = initialEffort,
): ReasoningEffort {
  const output = record(body.output_config);
  if (output.effort !== undefined) {
    const effort = effortValue(output.effort);
    if (!effort)
      throw new Problem(
        `Unsupported reasoning effort "${String(output.effort)}". Choose ${claudeEfforts.join(", ")}.`,
      );
    return effort;
  }
  if (body.reasoning_effort !== undefined) {
    const effort = effortValue(body.reasoning_effort);
    if (!effort)
      throw new Problem(
        `Unsupported reasoning effort "${String(body.reasoning_effort)}". Choose ${efforts.join(", ")}.`,
      );
    return effort;
  }
  const reasoning = record(body.reasoning);
  if (reasoning.effort !== undefined) {
    const effort = effortValue(reasoning.effort);
    if (!effort)
      throw new Problem(
        `Unsupported reasoning effort "${String(reasoning.effort)}". Choose ${efforts.join(", ")}.`,
      );
    return effort;
  }
  const budget = thinkingBudget(body.thinking);
  if (budget) return reasoningEffort(budget);
  return defaultEffort;
}

function reasoningText(value: unknown): string | undefined {
  if (typeof value === "string" && value) return value;
  if (Array.isArray(value)) {
    const text = value
      .map((part) => reasoningText(part))
      .filter((part): part is string => Boolean(part))
      .join("");
    return text || undefined;
  }
  const item = record(value);
  for (const key of ["thinking", "reasoning", "reasoning_content", "text"]) {
    if (typeof item[key] === "string" && item[key]) return item[key] as string;
  }
  return;
}

function thinkingBlock(text: string) {
  return { type: "thinking", thinking: text, signature: "" };
}

function openAITools(value: unknown) {
  if (!Array.isArray(value)) return undefined;
  return value.flatMap((raw) => {
    const tool = record(raw);
    if (typeof tool.name !== "string") return [];
    return [
      {
        type: "function",
        function: {
          name: tool.name,
          ...(typeof tool.description === "string" && {
            description: tool.description,
          }),
          parameters: tool.input_schema ?? { type: "object", properties: {} },
        },
      },
    ];
  });
}

function toolChoice(value: unknown) {
  if (value === "auto" || value === "none") return value;
  if (value === "any") return "required";
  const choice = record(value);
  if (choice.type === "tool" && typeof choice.name === "string")
    return { type: "function", function: { name: choice.name } };
}

export function toChatRequest(
  body: Record<string, unknown>,
  model: string,
  defaultEffort: ClaudeEffort = initialEffort,
) {
  const request: Record<string, unknown> = {
    model,
    messages: messagesForOpenAI(body),
    stream: body.stream === true,
  };
  const fields: [string, string][] = [
    ["max_tokens", "max_tokens"],
    ["temperature", "temperature"],
    ["top_p", "top_p"],
    ["stop_sequences", "stop"],
  ];
  for (const [from, to] of fields)
    if (body[from] !== undefined) request[to] = body[from];
  request.reasoning_effort = requestedEffort(body, defaultEffort);
  const tools = openAITools(body.tools);
  if (tools?.length) request.tools = tools;
  const choice = toolChoice(body.tool_choice);
  if (choice !== undefined) request.tool_choice = choice;
  return request;
}

function responseTools(value: unknown) {
  return openAITools(value)?.map((tool) => ({
    type: "function",
    ...record(tool.function),
  }));
}

function responseInput(body: Record<string, unknown>) {
  const messages: Record<string, unknown>[] = [];
  for (const message of messagesForOpenAI(body)) {
    if (message.role === "system") continue;
    if (message.role === "tool") {
      messages.push({
        type: "function_call_output",
        call_id: message.tool_call_id,
        output: message.content,
      });
      continue;
    }
    if (message.role === "assistant" && Array.isArray(message.tool_calls)) {
      for (const raw of message.tool_calls) {
        const call = record(raw);
        const fn = record(call.function);
        messages.push({
          type: "function_call",
          call_id: call.id,
          name: fn.name,
          arguments: fn.arguments,
        });
      }
    }
    if (message.content !== undefined)
      messages.push({ role: message.role, content: message.content });
  }
  return messages;
}

export function toResponsesRequest(
  body: Record<string, unknown>,
  model: string,
  defaultEffort: ClaudeEffort = initialEffort,
) {
  const system =
    body.system === undefined ? undefined : textContent(body.system);
  const request: Record<string, unknown> = {
    model,
    input: responseInput(body),
    stream: body.stream === true,
  };
  if (system) request.instructions = system;
  if (body.max_tokens !== undefined)
    request.max_output_tokens = body.max_tokens;
  request.reasoning = {
    effort: requestedEffort(body, defaultEffort),
    summary: "auto",
  };
  if (body.temperature !== undefined) request.temperature = body.temperature;
  if (body.top_p !== undefined) request.top_p = body.top_p;
  const tools = responseTools(body.tools);
  if (tools?.length) request.tools = tools;
  const choice = toolChoice(body.tool_choice);
  if (choice !== undefined) request.tool_choice = choice;
  return request;
}

function toAnthropicRequest(
  body: Record<string, unknown>,
  model: string,
  defaultEffort: ClaudeEffort,
) {
  const request: Record<string, unknown> = { ...body, model };
  const thinking = record(body.thinking);
  if (thinking.type === "enabled" || thinking.type === "disabled") {
    if (record(body.output_config).effort !== undefined)
      requestedEffort(body, defaultEffort);
    return request;
  }
  request.thinking = { type: "adaptive" };
  request.output_config = {
    ...record(body.output_config),
    effort: requestedEffort(body, defaultEffort),
  };
  return request;
}

function sanitizeProviderMessage(value: string, apiKey: string) {
  return value
    .replaceAll(apiKey, "[redacted]")
    .replace(
      /(bearer|x-api-key|api[-_ ]?key)\s*[:=]?\s*[^\s,;]+/gi,
      "$1 [redacted]",
    )
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 600);
}

async function providerFailure(
  response: Response,
  route: ClaudeRoute,
  effort?: unknown,
) {
  let detail = "";
  try {
    const text = await response.text();
    try {
      const parsed = record(JSON.parse(text));
      const error = record(parsed.error);
      const candidate = [
        error.message,
        error.detail,
        parsed.message,
        parsed.detail,
        typeof parsed.error === "string" ? parsed.error : undefined,
      ].find(
        (value): value is string => typeof value === "string" && Boolean(value),
      );
      detail = candidate ?? "";
    } catch {
      detail = text;
    }
  } catch {
    // The status still gives the caller a useful, sanitized failure.
  }
  const suffix =
    typeof effort === "string"
      ? ` while using reasoning effort "${effort}"`
      : "";
  const message = sanitizeProviderMessage(detail, route.apiKey);
  return failure(
    response.status >= 400 && response.status < 500 ? response.status : 502,
    "api_error",
    `The model provider rejected the request for ${route.upstreamID}${suffix} (HTTP ${response.status})${message ? `: ${message}` : "."}`,
  );
}

function usage(value: unknown) {
  const source = record(value);
  const details = record(source.prompt_tokens_details);
  return {
    input_tokens: Number(source.input_tokens ?? source.prompt_tokens) || 0,
    output_tokens:
      Number(source.output_tokens ?? source.completion_tokens) || 0,
    ...(Number(details.cached_tokens) > 0 && {
      cache_read_input_tokens: Number(details.cached_tokens),
    }),
  };
}

function toolInput(
  value: unknown,
  name: string,
  definitions: unknown,
): Record<string, unknown> | undefined {
  let parsed = value;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      return;
    }
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed))
    return;
  const input = record(parsed);
  if (!Array.isArray(definitions)) return;
  const definition = definitions.map(record).find((tool) => tool.name === name);
  if (!definition) return;
  const required = record(definition?.input_schema).required;
  if (
    Array.isArray(required) &&
    required.some((key) => typeof key === "string" && input[key] === undefined)
  )
    return;
  return input;
}

const invalidToolMessage =
  "The selected model returned invalid tool arguments. Try again, or use a model with compatible tool calling.";

function chatMessage(
  result: Record<string, unknown>,
  model: string,
  definitions: unknown,
) {
  const choices = Array.isArray(result.choices) ? result.choices : [];
  const choice = record(choices[0]);
  const message = record(choice.message);
  const content: Record<string, unknown>[] = [];
  let toolUse = false;
  const reasoning = reasoningText(
    message.reasoning_content ?? message.reasoning ?? message.thinking,
  );
  if (reasoning) content.push(thinkingBlock(reasoning));
  if (typeof message.content === "string" && message.content)
    content.push({ type: "text", text: message.content });
  if (Array.isArray(message.tool_calls))
    for (const raw of message.tool_calls) {
      const call = record(raw);
      const fn = record(call.function);
      const name = typeof fn.name === "string" ? fn.name : "";
      const input = toolInput(fn.arguments ?? "{}", name, definitions);
      if (!input) {
        content.push({ type: "text", text: invalidToolMessage });
        continue;
      }
      toolUse = true;
      content.push({
        type: "tool_use",
        id: call.id ?? "tool-use",
        name: name || "tool",
        input,
      });
    }
  const reason = choice.finish_reason;
  return {
    id: result.id ?? `msg_${crypto.randomUUID()}`,
    type: "message",
    role: "assistant",
    content,
    model,
    stop_reason: toolUse
      ? "tool_use"
      : reason === "length"
        ? "max_tokens"
        : "end_turn",
    stop_sequence: null,
    usage: usage(result.usage),
  };
}

function responseMessage(
  result: Record<string, unknown>,
  model: string,
  definitions: unknown,
) {
  const content: Record<string, unknown>[] = [];
  let toolUse = false;
  for (const raw of Array.isArray(result.output) ? result.output : []) {
    const item = record(raw);
    if (item.type === "reasoning") {
      const reasoning = reasoningText(item.summary ?? item.reasoning);
      if (reasoning) content.push(thinkingBlock(reasoning));
    }
    if (item.type === "message" && Array.isArray(item.content))
      for (const rawPart of item.content) {
        const part = record(rawPart);
        if (typeof part.text === "string")
          content.push({ type: "text", text: part.text });
      }
    if (item.type === "function_call") {
      const name = typeof item.name === "string" ? item.name : "";
      const input = toolInput(item.arguments ?? "{}", name, definitions);
      if (!input) {
        content.push({ type: "text", text: invalidToolMessage });
        continue;
      }
      toolUse = true;
      content.push({
        type: "tool_use",
        id: item.call_id ?? item.id ?? "tool-use",
        name: name || "tool",
        input,
      });
    }
  }
  const incomplete = record(result.incomplete_details);
  return {
    id: result.id ?? `msg_${crypto.randomUUID()}`,
    type: "message",
    role: "assistant",
    content,
    model,
    stop_reason: toolUse
      ? "tool_use"
      : incomplete.reason === "max_output_tokens"
        ? "max_tokens"
        : "end_turn",
    stop_sequence: null,
    usage: usage(result.usage),
  };
}

async function* events(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const sections = buffer.split(/\r?\n\r?\n/);
      buffer = sections.pop() ?? "";
      for (const section of sections) {
        const data = section
          .split(/\r?\n/)
          .filter((line) => line.startsWith("data:"))
          .map((line) => line.slice(5).trimStart())
          .join("\n");
        if (data && data !== "[DONE]") {
          try {
            yield JSON.parse(data) as Record<string, unknown>;
          } catch {
            // Ignore malformed keepalive frames.
          }
        }
      }
      if (done) break;
    }
  } finally {
    reader.releaseLock();
  }
}

function event(name: string, data: Record<string, unknown>) {
  return `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
}

function streamErrorMessage(deadline?: AbortSignal) {
  return deadline?.aborted && record(deadline.reason).name === "TimeoutError"
    ? "The model provider did not finish within the gateway timeout."
    : "The model provider stream ended unexpectedly.";
}

function chatStream(
  response: Response,
  model: string,
  definitions: unknown,
  deadline?: AbortSignal,
) {
  const body = response.body;
  if (!body) return new Response(null, { status: 502 });
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (name: string, data: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(event(name, data)));
      const id = `msg_${crypto.randomUUID()}`;
      let started = false;
      let textIndex: number | undefined;
      let thinkingIndex: number | undefined;
      let nextIndex = 0;
      const openBlocks = new Set<number>();
      let stopReason = "end_turn";
      let completed = false;
      const tools = new Map<
        number,
        { id: string; name: string; args: string }
      >();
      function startMessage() {
        if (started) return;
        started = true;
        send("message_start", {
          type: "message_start",
          message: {
            id,
            type: "message",
            role: "assistant",
            content: [],
            model,
            stop_reason: null,
            stop_sequence: null,
            usage: { input_tokens: 0, output_tokens: 0 },
          },
        });
      }
      function stopBlock(index: number) {
        if (!openBlocks.delete(index)) return;
        send("content_block_stop", {
          type: "content_block_stop",
          index,
        });
      }
      function stopContentBlocks() {
        for (const index of [...openBlocks].sort((a, b) => a - b))
          stopBlock(index);
      }
      try {
        for await (const chunk of events(body)) {
          startMessage();
          const choice = record(
            Array.isArray(chunk.choices) ? chunk.choices[0] : undefined,
          );
          const delta = record(choice.delta);
          const reasoning = reasoningText(
            delta.reasoning_content ?? delta.reasoning ?? delta.thinking,
          );
          if (reasoning) {
            if (thinkingIndex === undefined) {
              thinkingIndex = nextIndex++;
              openBlocks.add(thinkingIndex);
              send("content_block_start", {
                type: "content_block_start",
                index: thinkingIndex,
                content_block: {
                  type: "thinking",
                  thinking: "",
                  signature: "",
                },
              });
            }
            send("content_block_delta", {
              type: "content_block_delta",
              index: thinkingIndex,
              delta: { type: "thinking_delta", thinking: reasoning },
            });
          }
          if (typeof delta.content === "string" && delta.content) {
            if (textIndex === undefined) {
              textIndex = nextIndex++;
              openBlocks.add(textIndex);
              send("content_block_start", {
                type: "content_block_start",
                index: textIndex,
                content_block: { type: "text", text: "" },
              });
            }
            send("content_block_delta", {
              type: "content_block_delta",
              index: textIndex,
              delta: { type: "text_delta", text: delta.content },
            });
          }
          if (Array.isArray(delta.tool_calls))
            for (const rawCall of delta.tool_calls) {
              const call = record(rawCall);
              const sourceIndex = Number(call.index) || 0;
              const fn = record(call.function);
              let tool = tools.get(sourceIndex);
              if (!tool) {
                tool = {
                  id: `tool_${sourceIndex}`,
                  name: "",
                  args: "",
                };
                tools.set(sourceIndex, tool);
              }
              if (typeof call.id === "string") tool.id = call.id;
              if (typeof fn.name === "string") tool.name += fn.name;
              if (typeof fn.arguments === "string") tool.args += fn.arguments;
            }
          if (
            choice.finish_reason !== undefined &&
            choice.finish_reason !== null
          )
            completed = true;
          if (choice.finish_reason === "length") stopReason = "max_tokens";
        }
        if (!completed) throw new Error("The model stream ended unexpectedly.");
        startMessage();
        stopContentBlocks();
        for (const [sourceIndex, tool] of tools) {
          const input = toolInput(tool.args || "{}", tool.name, definitions);
          if (!tool.name || !input) {
            const index = nextIndex++;
            send("content_block_start", {
              type: "content_block_start",
              index,
              content_block: { type: "text", text: "" },
            });
            send("content_block_delta", {
              type: "content_block_delta",
              index,
              delta: { type: "text_delta", text: invalidToolMessage },
            });
            send("content_block_stop", { type: "content_block_stop", index });
            continue;
          }
          const index = nextIndex++;
          send("content_block_start", {
            type: "content_block_start",
            index,
            content_block: {
              type: "tool_use",
              id: tool.id || `tool_${sourceIndex}`,
              name: tool.name,
              input: {},
            },
          });
          send("content_block_delta", {
            type: "content_block_delta",
            index,
            delta: {
              type: "input_json_delta",
              partial_json: JSON.stringify(input),
            },
          });
          send("content_block_stop", { type: "content_block_stop", index });
          stopReason = "tool_use";
        }
        send("message_delta", {
          type: "message_delta",
          delta: { stop_reason: stopReason, stop_sequence: null },
          usage: { output_tokens: 0 },
        });
        send("message_stop", { type: "message_stop" });
        controller.close();
      } catch {
        try {
          send("error", {
            type: "error",
            error: { type: "api_error", message: streamErrorMessage(deadline) },
          });
          controller.close();
        } catch {
          controller.error(new Error(streamErrorMessage(deadline)));
        }
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  });
}

function responseStream(
  response: Response,
  model: string,
  definitions: unknown,
  deadline?: AbortSignal,
) {
  const body = response.body;
  if (!body) return new Response(null, { status: 502 });
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const encoder = new TextEncoder();
      const send = (name: string, data: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(event(name, data)));
      const id = `msg_${crypto.randomUUID()}`;
      let started = false;
      let nextIndex = 0;
      let textIndex: number | undefined;
      let thinkingIndex: number | undefined;
      const openBlocks = new Set<number>();
      let stopReason = "end_turn";
      let completed = false;
      const tools = new Map<
        string,
        { id: string; name: string; args: string }
      >();
      const toolKeys = new Map<string, string>();
      function startMessage() {
        if (started) return;
        started = true;
        send("message_start", {
          type: "message_start",
          message: {
            id,
            type: "message",
            role: "assistant",
            content: [],
            model,
            stop_reason: null,
            stop_sequence: null,
            usage: { input_tokens: 0, output_tokens: 0 },
          },
        });
      }
      function stopBlock(index: number) {
        if (!openBlocks.delete(index)) return;
        send("content_block_stop", {
          type: "content_block_stop",
          index,
        });
      }
      function stopContentBlocks() {
        for (const index of [...openBlocks].sort((a, b) => a - b))
          stopBlock(index);
      }
      try {
        for await (const chunk of events(body)) {
          startMessage();
          const type = chunk.type;
          if (type === "response.output_text.delta") {
            if (textIndex === undefined) {
              textIndex = nextIndex++;
              openBlocks.add(textIndex);
              send("content_block_start", {
                type: "content_block_start",
                index: textIndex,
                content_block: { type: "text", text: "" },
              });
            }
            if (typeof chunk.delta === "string")
              send("content_block_delta", {
                type: "content_block_delta",
                index: textIndex,
                delta: { type: "text_delta", text: chunk.delta },
              });
          }
          if (type === "response.reasoning_summary_text.delta") {
            if (thinkingIndex === undefined) {
              thinkingIndex = nextIndex++;
              openBlocks.add(thinkingIndex);
              send("content_block_start", {
                type: "content_block_start",
                index: thinkingIndex,
                content_block: {
                  type: "thinking",
                  thinking: "",
                  signature: "",
                },
              });
            }
            if (typeof chunk.delta === "string")
              send("content_block_delta", {
                type: "content_block_delta",
                index: thinkingIndex,
                delta: { type: "thinking_delta", thinking: chunk.delta },
              });
          }
          if (type === "response.output_item.added") {
            const item = record(chunk.item);
            if (item.type === "function_call") {
              const key = String(item.call_id ?? item.id ?? tools.size);
              const tool = {
                id: key,
                name: typeof item.name === "string" ? item.name : "",
                args: typeof item.arguments === "string" ? item.arguments : "",
              };
              tools.set(key, tool);
              toolKeys.set(key, key);
              if (item.id !== undefined) toolKeys.set(String(item.id), key);
              if (item.call_id !== undefined)
                toolKeys.set(String(item.call_id), key);
            }
          }
          if (type === "response.function_call_arguments.delta") {
            const key = toolKeys.get(String(chunk.item_id ?? ""));
            const tool = key ? tools.get(key) : undefined;
            if (tool && typeof chunk.delta === "string")
              tool.args += chunk.delta;
          }
          if (type === "response.function_call_arguments.done") {
            const key = toolKeys.get(String(chunk.item_id ?? ""));
            const tool = key ? tools.get(key) : undefined;
            if (tool && typeof chunk.arguments === "string")
              tool.args = chunk.arguments;
          }
          if (type === "response.completed") {
            completed = true;
            const result = record(chunk.response);
            const output = Array.isArray(result.output) ? result.output : [];
            for (const raw of output) {
              const item = record(raw);
              if (item.type !== "function_call") continue;
              const callID =
                item.call_id === undefined ? "" : String(item.call_id);
              const itemID = item.id === undefined ? "" : String(item.id);
              const key =
                toolKeys.get(callID) ??
                toolKeys.get(itemID) ??
                (callID || itemID || String(tools.size));
              let tool = tools.get(key);
              if (!tool) {
                tool = { id: callID || key, name: "", args: "" };
                tools.set(key, tool);
              }
              toolKeys.set(key, key);
              if (callID) toolKeys.set(callID, key);
              if (itemID) toolKeys.set(itemID, key);
              if (callID) tool.id = callID;
              if (typeof item.name === "string") tool.name = item.name;
              if (typeof item.arguments === "string")
                tool.args = item.arguments;
            }
            if (
              record(result.incomplete_details).reason === "max_output_tokens"
            )
              stopReason = "max_tokens";
          }
        }
        if (!completed) throw new Error("The model stream ended unexpectedly.");
        startMessage();
        stopContentBlocks();
        for (const tool of tools.values()) {
          const input = toolInput(tool.args || "{}", tool.name, definitions);
          if (!tool.name || !input) {
            const index = nextIndex++;
            send("content_block_start", {
              type: "content_block_start",
              index,
              content_block: { type: "text", text: "" },
            });
            send("content_block_delta", {
              type: "content_block_delta",
              index,
              delta: { type: "text_delta", text: invalidToolMessage },
            });
            send("content_block_stop", { type: "content_block_stop", index });
            continue;
          }
          const index = nextIndex++;
          send("content_block_start", {
            type: "content_block_start",
            index,
            content_block: {
              type: "tool_use",
              id: tool.id,
              name: tool.name,
              input: {},
            },
          });
          send("content_block_delta", {
            type: "content_block_delta",
            index,
            delta: {
              type: "input_json_delta",
              partial_json: JSON.stringify(input),
            },
          });
          send("content_block_stop", { type: "content_block_stop", index });
          stopReason = "tool_use";
        }
        send("message_delta", {
          type: "message_delta",
          delta: { stop_reason: stopReason, stop_sequence: null },
          usage: { output_tokens: 0 },
        });
        send("message_stop", { type: "message_stop" });
        controller.close();
      } catch {
        try {
          send("error", {
            type: "error",
            error: { type: "api_error", message: streamErrorMessage(deadline) },
          });
          controller.close();
        } catch {
          controller.error(new Error(streamErrorMessage(deadline)));
        }
      }
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8" },
  });
}

async function requestBody(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 32 * 1024 * 1024)
    throw new Problem("Request is larger than 32 MB.");
  const text = await request.text();
  if (text.length > 32 * 1024 * 1024)
    throw new Problem("Request is larger than 32 MB.");
  try {
    return record(JSON.parse(text));
  } catch {
    throw new Problem("Expected a JSON request body.");
  }
}

async function forward(
  request: Request,
  body: Record<string, unknown>,
  route: ClaudeRoute,
  upstreamFetch: GatewayFetch,
) {
  const protocol = route.profile.protocol;
  const upstreamID = route.upstreamID;
  const url =
    route.profile.base +
    (protocol === "anthropic"
      ? "/messages"
      : protocol === "responses"
        ? "/responses"
        : "/chat/completions");
  let outgoing: Record<string, unknown>;
  try {
    outgoing =
      protocol === "anthropic"
        ? toAnthropicRequest(
            body,
            upstreamID,
            route.defaultEffort ?? initialEffort,
          )
        : protocol === "responses"
          ? toResponsesRequest(
              body,
              upstreamID,
              route.defaultEffort ?? initialEffort,
            )
          : toChatRequest(
              body,
              upstreamID,
              route.defaultEffort ?? initialEffort,
            );
  } catch (error) {
    return failure(
      400,
      "invalid_request_error",
      error instanceof Problem ? error.message : "Invalid reasoning settings.",
    );
  }
  const headers = new Headers({
    accept: body.stream === true ? "text/event-stream" : "application/json",
    "content-type": "application/json",
  });
  if (protocol === "anthropic") {
    headers.set("x-api-key", route.apiKey);
    headers.set(
      "anthropic-version",
      request.headers.get("anthropic-version") ?? "2023-06-01",
    );
    const beta = request.headers.get("anthropic-beta");
    if (beta) headers.set("anthropic-beta", beta);
  } else headers.set("authorization", `Bearer ${route.apiKey}`);
  const deadline = AbortSignal.timeout(10 * 60 * 1000);
  let upstream: Response;
  try {
    upstream = await upstreamFetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(outgoing),
      redirect: "manual",
      signal: AbortSignal.any([request.signal, deadline]),
    });
  } catch (error) {
    if (deadline.aborted || record(error).name === "TimeoutError")
      return failure(
        504,
        "timeout_error",
        "The model provider did not finish within the gateway timeout.",
      );
    if (request.signal.aborted)
      return failure(499, "api_error", "The client cancelled the request.");
    return failure(
      502,
      "api_error",
      error instanceof Error && error.message
        ? `Could not reach the selected model provider: ${sanitizeProviderMessage(error.message, route.apiKey)}`
        : "Could not reach the selected model provider.",
    );
  }
  if (upstream.status >= 300 && upstream.status < 400)
    return failure(502, "api_error", "The model provider returned a redirect.");
  const effort =
    record(outgoing.reasoning).effort ??
    outgoing.reasoning_effort ??
    record(outgoing.output_config).effort;
  if (!upstream.ok) return providerFailure(upstream, route, effort);
  if (protocol === "anthropic")
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        "content-type":
          upstream.headers.get("content-type") ?? "application/json",
      },
    });
  if (body.stream === true)
    return protocol === "responses"
      ? responseStream(upstream, route.id, body.tools, deadline)
      : chatStream(upstream, route.id, body.tools, deadline);
  try {
    const result = record(await upstream.json());
    return Response.json(
      protocol === "responses"
        ? responseMessage(result, route.id, body.tools)
        : chatMessage(result, route.id, body.tools),
    );
  } catch {
    return failure(
      502,
      "api_error",
      "The model provider returned invalid JSON.",
    );
  }
}

export function createClaudeGateway(
  routes: readonly ClaudeRoute[],
  token: string,
  upstreamFetch: GatewayFetch = fetch,
) {
  const byID = new Map(routes.map((route) => [route.id, route]));
  return async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname;
    if (!authorized(request, token))
      return failure(401, "authentication_error", "Invalid gateway API key.");
    if (path === "/v1/models" && request.method === "GET")
      return Response.json(claudeModels(routes));
    if (path === "/v1/messages" && request.method === "POST") {
      let body: Record<string, unknown>;
      try {
        body = await requestBody(request);
      } catch (error) {
        return failure(
          400,
          "invalid_request_error",
          error instanceof Error ? error.message : "Invalid request.",
        );
      }
      const id = body.model;
      if (typeof id !== "string" || !byID.has(id))
        return failure(
          404,
          "not_found_error",
          "Model is not enabled in xcsync.",
        );
      return forward(request, body, byID.get(id)!, upstreamFetch);
    }
    return failure(404, "not_found_error", "Endpoint not found.");
  };
}

export async function startClaudeGateway(
  settings: ClaudeGatewaySettings,
  routes: readonly ClaudeRoute[],
) {
  let server: ReturnType<typeof Bun.serve>;
  try {
    server = Bun.serve({
      hostname: "127.0.0.1",
      port: settings.port,
      // Model providers and SSE streams can be quiet for longer than Bun's
      // ten-second default while a request is still active.
      idleTimeout: 0,
      fetch: createClaudeGateway(routes, settings.token),
    });
  } catch {
    throw new Problem(
      `Could not open 127.0.0.1:${settings.port}. Stop the other server or change the xcsync port.`,
    );
  }
  console.log("Claude Desktop gateway is running on this computer.");
  console.log(`Gateway base URL: ${server.url.origin}`);
  console.log(`Gateway API key: ${settings.token}`);
  console.log("Gateway auth scheme: Bearer");
  console.log(`Models: ${routes.map((route) => route.id).join(", ")}`);
  console.log("Leave this window open. Press Ctrl+C to stop the gateway.");
  await new Promise<void>((resolve) => {
    const stop = () => {
      server.stop(true);
      resolve();
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  });
}
