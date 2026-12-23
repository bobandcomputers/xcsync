import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  claudeModels,
  claudeModelMasks,
  claudeRouteID,
  createClaudeGateway,
  claudeGatewaySettings,
  newClaudeGatewaySettings,
  saveClaudeGatewaySettings,
  toChatRequest,
  toResponsesRequest,
  type ClaudeRoute,
} from "../src/claude-gateway";
import type { Profile } from "../src/state";

const profile = (protocol: Profile["protocol"]): Profile => ({
  name: "work",
  base: "https://provider.example/v1",
  credential: "credential",
  minutes: 0,
  picks: null,
  protocol,
});

const route = (
  protocol: Profile["protocol"] = "anthropic",
  id = "claude-sonnet-5",
  upstreamID = id,
): ClaudeRoute => ({
  profile: profile(protocol),
  apiKey: "upstream-key",
  id,
  upstreamID,
});

const request = (path: string, body?: unknown, token = "local-token") =>
  new Request(`http://127.0.0.1:43183${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      authorization: `Bearer ${token}`,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

test("creates a Claude Desktop model list and protects it with the local token", async () => {
  const handler = createClaudeGateway([route()], "local-token");
  expect((await handler(request("/v1/models"))).status).toBe(200);
  expect(await (await handler(request("/v1/models"))).json()).toEqual({
    data: [
      {
        type: "model",
        id: "claude-sonnet-5",
      },
    ],
    has_more: false,
  });
  expect(
    (await handler(request("/v1/models", undefined, "wrong"))).status,
  ).toBe(401);
});

test("forwards native Anthropic requests and its authentication", async () => {
  let seen: { url: string; key: string | null; body: unknown } | undefined;
  const handler = createClaudeGateway(
    [route()],
    "local-token",
    async (input, init) => {
      seen = {
        url: String(input),
        key: new Headers(init?.headers).get("x-api-key"),
        body: JSON.parse(String(init?.body)),
      };
      return Response.json({
        id: "msg_1",
        type: "message",
        role: "assistant",
        content: [{ type: "text", text: "Hello" }],
        model: "claude-sonnet-5",
        stop_reason: "end_turn",
        usage: { input_tokens: 2, output_tokens: 1 },
      });
    },
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  expect(response.status).toBe(200);
  expect(seen).toEqual({
    url: "https://provider.example/v1/messages",
    key: "upstream-key",
    body: {
      model: "claude-sonnet-5",
      max_tokens: 100,
      messages: [{ role: "user", content: "Hi" }],
      thinking: { type: "adaptive" },
      output_config: { effort: "max" },
    },
  });
  const output = (await response.json()) as {
    content: { text: string }[];
  };
  expect(output.content[0]!.text).toBe("Hello");
});

test("uses a Claude-shaped route while forwarding the underlying model ID", async () => {
  let outgoing: Record<string, unknown> | undefined;
  const handler = createClaudeGateway(
    [route("chat", "claude-sonnet-5-gpt-4o", "gpt-4o")],
    "local-token",
    async (_input, init) => {
      outgoing = JSON.parse(String(init?.body));
      return Response.json({
        id: "chatcmpl_1",
        choices: [{ message: { role: "assistant", content: "Hello" } }],
      });
    },
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5-gpt-4o",
      max_tokens: 100,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  expect(response.status).toBe(200);
  expect(outgoing?.model).toBe("gpt-4o");
  expect(((await response.json()) as { model: string }).model).toBe(
    "claude-sonnet-5-gpt-4o",
  );
});

test("does not send a tool call with missing required details to Claude Desktop", async () => {
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      Response.json({
        choices: [
          {
            finish_reason: "tool_calls",
            message: {
              tool_calls: [
                {
                  id: "call-1",
                  function: {
                    name: "create_file",
                    arguments: JSON.stringify({ content: "<svg />" }),
                  },
                },
              ],
            },
          },
        ],
      }),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      messages: [{ role: "user", content: "Create an SVG file." }],
      tools: [
        {
          name: "create_file",
          input_schema: {
            type: "object",
            required: ["filename", "content"],
            properties: {
              filename: { type: "string" },
              content: { type: "string" },
            },
          },
        },
      ],
    }),
  );
  const result = (await response.json()) as {
    stop_reason: string;
    content: { type: string; text?: string }[];
  };
  expect(result.stop_reason).toBe("end_turn");
  expect(result.content.some((item) => item.type === "tool_use")).toBe(false);
  expect(result.content.at(-1)?.text).toContain("invalid tool arguments");
});

test("marks a valid tool call correctly even if the provider says stop", async () => {
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              tool_calls: [
                {
                  id: "call-1",
                  function: {
                    name: "create_file",
                    arguments: JSON.stringify({
                      filename: "image.svg",
                      content: "<svg />",
                    }),
                  },
                },
              ],
            },
          },
        ],
      }),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      messages: [{ role: "user", content: "Create an SVG file." }],
      tools: [
        {
          name: "create_file",
          input_schema: {
            type: "object",
            required: ["filename", "content"],
            properties: {
              filename: { type: "string" },
              content: { type: "string" },
            },
          },
        },
      ],
    }),
  );
  const result = (await response.json()) as {
    stop_reason: string;
    content: { type: string }[];
  };
  expect(result.stop_reason).toBe("tool_use");
  expect(result.content[0]?.type).toBe("tool_use");
});

test("keeps Anthropic model names recognizable", () => {
  expect(claudeModelMasks).toContain("claude-sonnet-5");
  expect(claudeRouteID("gpt-6.3-astra", "claude-sonnet-5")).toBe(
    "claude-sonnet-5",
  );
  expect(claudeRouteID("claude-sonnet-5")).toBe("claude-sonnet-5");
  expect(claudeRouteID("anthropic/claude-sonnet-5")).toBe(
    "anthropic/claude-sonnet-5",
  );
  expect(claudeRouteID("openrouter/anthropic/claude-sonnet-5")).toBe(
    "claude-sonnet-5",
  );
  expect(claudeRouteID("openai/gpt-4o")).toBe("claude-sonnet-5-openai-gpt-4o");
  expect(claudeRouteID("gpt-6.3-astra")).toBe("claude-sonnet-5-gpt-6.3-astra");
  expect(claudeRouteID("claude-gpt-6.3-astra")).toBe(
    "claude-sonnet-5-claude-gpt-6.3-astra",
  );
});

test("translates Claude messages to Chat Completions", () => {
  expect(
    toChatRequest(
      {
        system: "Be concise.",
        max_tokens: 100,
        messages: [
          { role: "user", content: "Use the tool." },
          {
            role: "assistant",
            content: [
              { type: "text", text: "I will." },
              {
                type: "tool_use",
                id: "call-1",
                name: "lookup",
                input: { q: "x" },
              },
            ],
          },
          {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: "call-1",
                content: "done",
              },
            ],
          },
        ],
        tools: [
          {
            name: "lookup",
            description: "Look up a value",
            input_schema: { type: "object", properties: {} },
          },
        ],
      },
      "claude-sonnet-5",
    ),
  ).toEqual({
    model: "claude-sonnet-5",
    messages: [
      { role: "system", content: "Be concise." },
      { role: "user", content: "Use the tool." },
      {
        role: "assistant",
        content: "I will.",
        tool_calls: [
          {
            id: "call-1",
            type: "function",
            function: { name: "lookup", arguments: '{"q":"x"}' },
          },
        ],
      },
      { role: "tool", tool_call_id: "call-1", content: "done" },
    ],
    stream: false,
    max_tokens: 100,
    reasoning_effort: "max",
    tools: [
      {
        type: "function",
        function: {
          name: "lookup",
          description: "Look up a value",
          parameters: { type: "object", properties: {} },
        },
      },
    ],
  });
});

test("translates Claude messages to Responses", () => {
  expect(
    toResponsesRequest(
      {
        system: [{ type: "text", text: "Be concise." }],
        max_tokens: 100,
        messages: [{ role: "user", content: "Hi" }],
      },
      "claude-sonnet-5",
    ),
  ).toEqual({
    model: "claude-sonnet-5",
    instructions: "Be concise.",
    input: [{ role: "user", content: "Hi" }],
    stream: false,
    max_output_tokens: 100,
    reasoning: { effort: "max", summary: "auto" },
  });
});

test("translates all explicit effort levels without changing output limits", () => {
  for (const effort of [
    "low",
    "medium",
    "high",
    "xhigh",
    "max",
    "none",
    "minimal",
  ]) {
    expect(
      toChatRequest(
        {
          output_config: { effort },
          max_tokens: 100,
          messages: [{ role: "user", content: "Solve this carefully." }],
        },
        "gpt-6.3-astra",
      ),
    ).toMatchObject({ reasoning_effort: effort, max_tokens: 100 });
    expect(
      toResponsesRequest(
        {
          output_config: { effort },
          max_tokens: 100,
          messages: [{ role: "user", content: "Solve this carefully." }],
        },
        "gpt-6.3-astra",
      ),
    ).toMatchObject({
      reasoning: { effort, summary: "auto" },
      max_output_tokens: 100,
    });
  }
});

test("uses the saved default and gives output_config effort priority", () => {
  expect(
    toChatRequest(
      { max_tokens: 100, messages: [{ role: "user", content: "Hi" }] },
      "gpt-6.3-astra",
      "high",
    ),
  ).toMatchObject({ reasoning_effort: "high", max_tokens: 100 });
  expect(
    toChatRequest(
      {
        thinking: { type: "enabled", budget_tokens: 4096 },
        output_config: { effort: "xhigh" },
        max_tokens: 100,
        messages: [{ role: "user", content: "Solve this carefully." }],
      },
      "gpt-6.3-astra",
    ),
  ).toMatchObject({
    reasoning_effort: "xhigh",
    max_tokens: 100,
  });
  expect(
    toResponsesRequest(
      {
        thinking: { type: "enabled", budget_tokens: 8192 },
        max_tokens: 100,
        messages: [{ role: "user", content: "Solve this carefully." }],
      },
      "gpt-6.3-astra",
    ),
  ).toMatchObject({
    reasoning: { effort: "high" },
    max_output_tokens: 100,
  });
});

test("rejects unsupported reasoning efforts before contacting the provider", async () => {
  let calls = 0;
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () => {
      calls++;
      return Response.json({ choices: [] });
    },
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      output_config: { effort: "impossible" },
      max_tokens: 100,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  expect(response.status).toBe(400);
  const result = (await response.json()) as { error: { message: string } };
  expect(result.error.message).toContain("impossible");
  expect(calls).toBe(0);
});

test("loads old gateway settings with the maximum default", () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-claude-settings-"));
  try {
    writeFileSync(
      join(root, "claude-gateway.json"),
      JSON.stringify({
        version: 1,
        port: 43183,
        token: "a".repeat(43),
        profile: "claude",
        models: ["gpt-6.3-astra"],
      }),
    );
    expect(claudeGatewaySettings(root)?.defaultEffort).toBe("max");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("persists a configured default reasoning effort", () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-claude-settings-"));
  try {
    const settings = newClaudeGatewaySettings("claude", ["gpt-6.3-astra"]);
    settings.defaultEffort = "xhigh";
    saveClaudeGatewaySettings(root, settings);
    expect(claudeGatewaySettings(root)?.defaultEffort).toBe("xhigh");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("returns provider reasoning as an Anthropic thinking block", async () => {
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      Response.json({
        id: "chatcmpl_reasoning",
        choices: [
          {
            finish_reason: "stop",
            message: {
              reasoning_content: "I checked the constraints first.",
              content: "Here is the result.",
            },
          },
        ],
      }),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      thinking: { type: "enabled", budget_tokens: 2048 },
      max_tokens: 100,
      messages: [{ role: "user", content: "Solve this." }],
    }),
  );
  const result = (await response.json()) as {
    content: {
      type: string;
      thinking?: string;
      signature?: string;
      text?: string;
    }[];
  };
  expect(result.content[0]).toEqual({
    type: "thinking",
    thinking: "I checked the constraints first.",
    signature: "",
  });
  expect(result.content[1]).toEqual({
    type: "text",
    text: "Here is the result.",
  });
});

test("returns a sanitized provider rejection without retrying", async () => {
  let calls = 0;
  const handler = createClaudeGateway(
    [route("responses")],
    "local-token",
    async () => {
      calls++;
      return Response.json(
        {
          error: {
            message: "reasoning effort max is unsupported; Bearer upstream-key",
          },
        },
        { status: 400 },
      );
    },
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      output_config: { effort: "max" },
      max_tokens: 100,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  const result = (await response.json()) as {
    error: { message: string };
  };
  expect(response.status).toBe(400);
  expect(result.error.message).toContain('reasoning effort "max"');
  expect(result.error.message).toContain("unsupported");
  expect(result.error.message).not.toContain("upstream-key");
  expect(calls).toBe(1);
});

test("reports a provider timeout without retrying", async () => {
  let calls = 0;
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () => {
      calls++;
      throw Object.assign(new Error("request took too long"), {
        name: "TimeoutError",
      });
    },
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  const result = (await response.json()) as {
    error: { message: string };
  };
  expect(response.status).toBe(504);
  expect(result.error.message).toContain("did not finish");
  expect(calls).toBe(1);
});

test("translates streamed Chat Completions into Anthropic events", async () => {
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      new Response(
        `data: ${JSON.stringify({ choices: [{ delta: { content: "Hello" } }] })}\n\n` +
          `data: ${JSON.stringify({ choices: [{ delta: { content: "!" }, finish_reason: "stop" }] })}\n\n` +
          "data: [DONE]\n\n",
        { headers: { "content-type": "text/event-stream" } },
      ),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      stream: true,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  const text = await response.text();
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  expect(text).toContain('"type":"text_delta","text":"Hello"');
  expect(text).toContain('"type":"text_delta","text":"!"');
  expect(text).toContain('"stop_reason":"end_turn"');
});

test("keeps streamed thinking and text block stops in block order", async () => {
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      new Response(
        `data: ${JSON.stringify({ choices: [{ delta: { reasoning_content: "Plan. " } }] })}\n\n` +
          `data: ${JSON.stringify({ choices: [{ delta: { content: "Done." }, finish_reason: "stop" }] })}\n\n` +
          "data: [DONE]\n\n",
        { headers: { "content-type": "text/event-stream" } },
      ),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      stream: true,
      messages: [{ role: "user", content: "Hi" }],
    }),
  );
  const text = await response.text();
  const thinkingStart = text.indexOf('"type":"thinking"');
  const textStart = text.indexOf('"type":"text"');
  const firstStop = text.indexOf('"type":"content_block_stop"');
  const secondStop = text.indexOf('"type":"content_block_stop"', firstStop + 1);
  expect(thinkingStart).toBeGreaterThanOrEqual(0);
  expect(textStart).toBeGreaterThan(thinkingStart);
  expect(firstStop).toBeGreaterThan(textStart);
  expect(secondStop).toBeGreaterThan(firstStop);
});

test("validates streamed tool arguments before emitting a tool-use block", async () => {
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      new Response(
        `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: "call-1", function: { name: "create_file", arguments: '{"content":"<svg />"}' } }] } }] })}\n\n` +
          `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "tool_calls" }] })}\n\n` +
          "data: [DONE]\n\n",
        { headers: { "content-type": "text/event-stream" } },
      ),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      stream: true,
      messages: [{ role: "user", content: "Create an SVG file." }],
      tools: [
        {
          name: "create_file",
          input_schema: {
            type: "object",
            required: ["filename", "content"],
            properties: {
              filename: { type: "string" },
              content: { type: "string" },
            },
          },
        },
      ],
    }),
  );
  const text = await response.text();
  expect(text).toContain("invalid tool arguments");
  expect(text).not.toContain('"type":"tool_use"');
  expect(text).toContain('"stop_reason":"end_turn"');
});

test("emits a validated streamed tool call with its complete arguments", async () => {
  const args = JSON.stringify({
    filename: "pelican.svg",
    content: "<svg />",
  });
  const handler = createClaudeGateway(
    [route("chat")],
    "local-token",
    async () =>
      new Response(
        `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: "call-1", function: { name: "create_file", arguments: args } }] } }] })}\n\n` +
          `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: "tool_calls" }] })}\n\n` +
          "data: [DONE]\n\n",
        { headers: { "content-type": "text/event-stream" } },
      ),
  );
  const response = await handler(
    request("/v1/messages", {
      model: "claude-sonnet-5",
      max_tokens: 100,
      stream: true,
      messages: [{ role: "user", content: "Create an SVG file." }],
      tools: [
        {
          name: "create_file",
          input_schema: {
            type: "object",
            required: ["filename", "content"],
            properties: {
              filename: { type: "string" },
              content: { type: "string" },
            },
          },
        },
      ],
    }),
  );
  const text = await response.text();
  expect(text).toContain('"type":"tool_use"');
  expect(text).toContain(
    '"partial_json":"{\\"filename\\":\\"pelican.svg\\",\\"content\\":\\"<svg />\\"}"',
  );
  expect(text).toContain('"stop_reason":"tool_use"');
});

test("generates a stable gateway configuration with a private token", () => {
  const settings = newClaudeGatewaySettings(
    "work",
    ["gpt-6.3-astra"],
    undefined,
    undefined,
    { "gpt-6.3-astra": "claude-sonnet-5" },
  );
  expect(settings.port).toBe(43183);
  expect(settings.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(settings.models).toEqual(["gpt-6.3-astra"]);
  expect(settings.modelMasks).toEqual({ "gpt-6.3-astra": "claude-sonnet-5" });
});
