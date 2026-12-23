import { expect, test } from "bun:test";
import {
  anthropicModelInventory,
  discover,
  discoverModels,
  endpoint,
  inventory,
  modelInventory,
} from "../src/discovery";
import { visible, type Profile } from "../src/state";

test("discovery keeps only supported metadata, including negative answers and zero prices", () => {
  const result = modelInventory({
    data: [
      {
        id: "lab/chat",
        capabilities: { tools: false, temperature: true },
        architecture: {
          input_modalities: ["text", "image"],
          output_modalities: ["text"],
        },
        context_length: 128000,
        top_provider: { max_completion_tokens: 4096 },
        supported_parameters: ["tools", "reasoning", "structured_outputs"],
        reasoning_efforts: ["low", "high"],
        pricing: { prompt: "0", completion: "0.000002" },
        family: "lab",
        created: 1700000000,
        headers: { Authorization: "private" },
        body: { bad: true },
      },
      "lab/chat",
      { id: "art", type: "image" },
      {
        id: "bad",
        family: "evil\n",
        context_length: -1,
        tools: "false",
        pricing: { prompt: "", completion: "-1" },
      },
    ],
  });
  expect(result.ids).toEqual(["art", "bad", "lab/chat"]);
  expect(result.metadata).toEqual({
    art: { type: "image" },
    "lab/chat": {
      tools: false,
      temperature: true,
      input: ["text", "image"],
      output: ["text"],
      context: 128000,
      maxOutput: 4096,
      reasoning: true,
      structuredOutput: true,
      efforts: ["low", "high"],
      family: "lab",
      released: 1700000000000,
      inputPrice: 0,
      outputPrice: 2,
    },
  });
});

test("parses Anthropic model metadata", () => {
  expect(
    anthropicModelInventory({
      data: [
        {
          id: "claude-sonnet-5",
          display_name: "Claude Sonnet",
          max_tokens: 8192,
          created_at: "2026-01-01T00:00:00Z",
        },
      ],
      has_more: false,
    }),
  ).toEqual({
    ids: ["claude-sonnet-5"],
    metadata: {
      "claude-sonnet-5": {
        type: "chat",
        maxOutput: 8192,
        released: 1767225600000,
      },
    },
  });
});

test("keeps versioned routes and rejects insecure endpoints", () => {
  expect(endpoint("https://example.org/api/v1/models/")).toBe(
    "https://example.org/api/v1",
  );
  for (const url of [
    "http://example.org",
    "https://a:b@example.org",
    "https://example.org/?token=abc",
  ])
    expect(() => endpoint(url)).toThrow();
});
test("rejects incomplete inventories and unsafe terminal output", () => {
  for (const body of [
    { data: [] },
    { data: ["a"], has_more: true },
    [{ id: "a" }, {}],
    ["a\x1b[31m"],
    ["a\n"],
  ])
    expect(() => inventory(body)).toThrow();
});
test("selections survive unavailable models", () => {
  const p: Profile = {
    name: "team",
    base: "https://example.org",
    credential: "test",
    minutes: 5,
    picks: ["lab/chat"],
    protocol: "chat",
  };
  expect(visible(p, ["other"])).toEqual([]);
  expect(
    visible(
      p,
      inventory({
        data: [{ id: "lab/chat" }, { id: "other" }, { id: "lab/chat" }],
      }),
    ),
  ).toEqual(["lab/chat"]);
});
test("sends a bearer token only to the selected endpoint", async () => {
  const requests: string[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(r) {
      const path = new URL(r.url).pathname;
      requests.push(path);
      if (path === "/redirect/models")
        return Response.redirect(new URL("/wrong", r.url).href);
      if (r.headers.get("authorization") !== "Bearer test")
        return new Response("private response", { status: 401 });
      return Response.json({
        data: [{ id: "bot" }, { id: "img", type: "image" }],
      });
    },
  });
  try {
    const base = server.url.origin;
    expect(await discover(base + "/v1", "test")).toEqual(["bot"]);
    await expect(discover(base, "wrong")).rejects.toThrow("401");
    await expect(discover(base + "/redirect", "test")).rejects.toThrow(
      "Redirects",
    );
    expect(requests).toEqual(["/v1/models", "/models", "/redirect/models"]);
  } finally {
    server.stop(true);
  }
});

test("discovers native Anthropic models with required headers and pagination", async () => {
  const requests: {
    path: string;
    key: string | null;
    version: string | null;
  }[] = [];
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(request) {
      const url = new URL(request.url);
      requests.push({
        path: url.pathname + url.search,
        key: request.headers.get("x-api-key"),
        version: request.headers.get("anthropic-version"),
      });
      if (request.headers.has("authorization"))
        return new Response("wrong authentication", { status: 401 });
      const after = url.searchParams.get("after_id");
      return Response.json(
        after
          ? {
              data: [{ id: "claude-b", max_tokens: 4096 }],
              has_more: false,
            }
          : {
              data: [{ id: "claude-a", max_tokens: 2048 }],
              has_more: true,
              last_id: "cursor-a",
            },
      );
    },
  });
  try {
    expect(
      await discoverModels(
        server.url.origin + "/v1",
        "anthropic-key",
        "anthropic",
      ),
    ).toEqual({
      ids: ["claude-a", "claude-b"],
      metadata: {
        "claude-a": { type: "chat", maxOutput: 2048 },
        "claude-b": { type: "chat", maxOutput: 4096 },
      },
    });
    expect(requests).toEqual([
      {
        path: "/v1/models",
        key: "anthropic-key",
        version: "2023-06-01",
      },
      {
        path: "/v1/models?after_id=cursor-a",
        key: "anthropic-key",
        version: "2023-06-01",
      },
    ]);
  } finally {
    server.stop(true);
  }
});
