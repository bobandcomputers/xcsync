import { expect, test } from "bun:test";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { checkToolCalling } from "../src/tool-check";
import {
  saveCatalog,
  saveToolCheck,
  toolChecks,
  type Profile,
} from "../src/state";

test("new catalog models are untested until a result is saved", () => {
  const root = join(tmpdir(), `xcsync-tool-state-${crypto.randomUUID()}`);
  const p: Profile = {
    name: "mock",
    base: "https://example.org",
    credential: "test",
    minutes: 0,
    picks: null,
    protocol: "chat",
  };
  try {
    saveCatalog(root, p, { ids: ["model"], metadata: {} });
    expect(toolChecks(root, p).model).toMatchObject({
      status: "untested",
      toolCall: false,
      roundTrip: false,
    });
    saveToolCheck(root, p, "model", {
      status: "passed",
      checked: Date.now(),
      elapsed: 12,
      toolCall: true,
      roundTrip: true,
    });
    expect(toolChecks(root, p).model?.status).toBe("passed");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test(
  "tool check runs a mock tool call and receives the continuation",
  { timeout: 30_000 },
  async () => {
    const root = join(tmpdir(), `xcsync-tool-probe-${crypto.randomUUID()}`);
    const config = join(root, "opencode");
    mkdirSync(join(config, "plugins"), { recursive: true });
    const server = Bun.serve({
      hostname: "127.0.0.1",
      port: 0,
      async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname === "/v1/models")
          return Response.json({ data: [{ id: "model" }] });
        if (url.pathname !== "/v1/chat/completions")
          return new Response("not found", { status: 404 });
        const body = (await request.json()) as {
          messages?: unknown;
        };
        const prompt = JSON.stringify(body.messages);
        const name =
          prompt.match(/xcsync_probe_[A-Za-z0-9_]+/)?.[0] ?? "xcsync_probe";
        const hasResult = prompt.includes('"role":"tool"');
        const chunks = hasResult
          ? [
              {
                choices: [
                  {
                    delta: { content: "xcsync_probe_complete" },
                    finish_reason: null,
                  },
                ],
              },
              { choices: [{ delta: {}, finish_reason: "stop" }] },
            ]
          : [
              {
                choices: [
                  {
                    delta: {
                      tool_calls: [
                        {
                          index: 0,
                          id: "call_1",
                          type: "function",
                          function: {
                            name,
                            arguments: JSON.stringify({ token: "probe" }),
                          },
                        },
                      ],
                    },
                    finish_reason: null,
                  },
                ],
              },
              { choices: [{ delta: {}, finish_reason: "tool_calls" }] },
            ];
        const stream = new ReadableStream({
          start(controller) {
            for (const chunk of chunks)
              controller.enqueue(`data: ${JSON.stringify(chunk)}\n\n`);
            controller.enqueue("data: [DONE]\n\n");
            controller.close();
          },
        });
        return new Response(stream, {
          headers: { "content-type": "text/event-stream" },
        });
      },
    });
    writeFileSync(
      join(config, "opencode.json"),
      JSON.stringify({
        provider: {
          "xcsync-mock": {
            npm: "@opencode/ai/providers/openai-compatible",
            options: {
              baseURL: `http://127.0.0.1:${server.port}/v1`,
              apiKey: "mock",
            },
            models: { model: { name: "model", tool_call: true } },
          },
        },
      }),
    );
    const executable = Bun.which("opencode");
    const environment = {
      ...process.env,
      ...(executable && { XCSYNC_OPENCODE_CLI: executable }),
      XDG_CONFIG_HOME: root,
      XDG_DATA_HOME: join(root, "data"),
      XDG_STATE_HOME: join(root, "state"),
      XDG_CACHE_HOME: join(root, "cache"),
      APPDATA: root,
      LOCALAPPDATA: join(root, "local"),
    } as Record<string, string>;
    try {
      const result = await checkToolCalling(
        {
          name: "mock",
          base: "https://example.org",
          credential: "test",
          minutes: 0,
          picks: null,
          protocol: "chat",
        },
        "model",
        environment,
      );
      expect(result).toMatchObject({
        status: "passed",
        toolCall: true,
        roundTrip: true,
      });
    } finally {
      server.stop(true);
      rmSync(root, { recursive: true, force: true });
    }
  },
);
