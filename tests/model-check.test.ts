import { expect, test } from "bun:test";
import type { ExperimentalGenerateApi } from "@opencode/client/promise/api";
import { checkModel } from "../src/model-check";

function client(text: ExperimentalGenerateApi["text"]) {
  return { experimental: { generate: { text } } };
}

test("asks OpenCode for one stateless greeting using the exact provider and model", async () => {
  const requests: unknown[] = [];
  const c = client(async (input, options) => {
    requests.push(input);
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    return { text: "Hello!" };
  });
  const result = await checkModel(c, "xcsync-team", "org/model");
  expect(requests).toEqual([
    {
      model: { providerID: "xcsync-team", id: "org/model" },
      prompt: expect.stringContaining("hello"),
    },
  ]);
  expect(result).toMatchObject({ status: "replied", message: "Hello!" });
  expect(result.elapsed).toBeGreaterThanOrEqual(0);
});

test("only visible text counts as a reply", async () => {
  for (const text of ["", "  \t\r\n", "\x1b[0m\u200b\u202e"]) {
    const result = await checkModel(
      client(async () => ({ text })),
      "p",
      "m",
    );
    expect(result).toMatchObject({
      status: "failed",
      error: "No text reply from the model.",
    });
  }
});

test("keeps multilingual replies on one line and limits terminal width", async () => {
  const text = "\x1b[31mسلام\x1b[0m\r\nHello\u202e\x07 " + "界".repeat(300);
  const result = await checkModel(
    client(async () => ({ text })),
    "p",
    "m",
  );
  if (result.status !== "replied") throw new Error(result.error);
  expect(result.message).toStartWith("سلام Hello 界");
  expect(result.message).toEndWith("…");
  expect(Bun.stringWidth(result.message)).toBeLessThanOrEqual(240);
});

test("explains OpenCode and provider errors without exposing their raw messages", async () => {
  for (const [details, expected] of [
    [{ _tag: "ModelNotFoundError" }, /xcsync sync.*\/reload/],
    [{ _tag: "ProviderNotFoundError" }, /not registered/],
    [{ _tag: "UnsupportedModelError" }, /cannot use this model for text/],
    [
      { _tag: "ProviderRequestError", reason: "authentication", status: 403 },
      /HTTP 403.*permissions/,
    ],
    [
      { _tag: "ProviderRequestError", reason: "rate_limit", status: 429 },
      /HTTP 429.*Rate limited/,
    ],
    [{ _tag: "ProviderRequestError", reason: "overloaded" }, /busy/],
    [{ _tag: "ProviderRequestError", reason: "content_filter" }, /filtered/],
    [
      { _tag: "ProviderRequestError", reason: "invalid_request" },
      /request format/,
    ],
    [
      { _tag: "ProviderRequestError", reason: "provider", status: 502 },
      /HTTP 502/,
    ],
    [{}, /OpenCode could not generate/],
  ] as const) {
    const c = client(async () => {
      throw Object.assign(new Error("private details"), details);
    });
    const result = await checkModel(c, "p", "m");
    if (result.status !== "failed") throw new Error("Expected a failed check");
    expect(result.error).toMatch(expected);
    expect(result.error).not.toContain("private details");
  }
});

test("cancellation and timeout interrupt in-flight OpenCode requests", async () => {
  const c = client(async (_, options) => {
    const signal = options!.signal!;
    await new Promise<void>((_, reject) => {
      signal.addEventListener("abort", () => reject(new Error("Transport")), {
        once: true,
      });
    });
    return { text: "late reply" };
  });
  const controller = new AbortController();
  const pending = checkModel(c, "p", "m", controller.signal);
  controller.abort();
  expect(await pending).toMatchObject({
    status: "failed",
    error: "Cancelled.",
  });
  const timedOut = await checkModel(c, "p", "m", AbortSignal.timeout(20));
  expect(timedOut).toMatchObject({
    status: "failed",
    error: expect.stringContaining("timed out"),
  });
});
