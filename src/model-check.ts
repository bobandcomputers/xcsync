import {
  isModelNotFoundError,
  isProviderNotFoundError,
  isProviderRequestError,
  isUnsupportedModelError,
  type ProviderRequestError,
} from "@opencode/client";
import type { ExperimentalGenerateApi } from "@opencode/client/promise/api";

type GenerationClient = {
  experimental: { generate: Pick<ExperimentalGenerateApi, "text"> };
};

export type ModelCheckResult =
  | { status: "replied"; message: string; elapsed: number }
  | { status: "failed"; error: string; elapsed: number };

function safeMessage(value: string) {
  const message = Bun.stripANSI(value)
    .replace(/[\p{Cc}\p{Bidi_Control}\s]+/gu, " ")
    .trim();
  const width = Bun.stringWidth(message);
  if (!width) return "";
  return width > 240 ? Bun.sliceAnsi(message, 0, 239) + "…" : message;
}

function providerMessage(reason: ProviderRequestError["reason"]) {
  switch (reason) {
    case "authentication":
      return "Check the OpenCode account and its permissions.";
    case "rate_limit":
      return "Rate limited. Try again later.";
    case "overloaded":
      return "The provider is busy. Try again later.";
    case "content_filter":
      return "The provider filtered the request or reply.";
    case "invalid_request":
      return "The provider rejected the request. Check the model and request format.";
    default:
      return "The provider could not generate a reply.";
  }
}

function failure(error: unknown, signal: AbortSignal) {
  if (signal.aborted)
    return signal.reason?.name === "TimeoutError"
      ? "The model request timed out."
      : "Cancelled.";
  if (isModelNotFoundError(error) || isProviderNotFoundError(error))
    return "Model not registered in OpenCode. Run xcsync sync, then /reload in OpenCode.";
  if (isUnsupportedModelError(error))
    return "OpenCode cannot use this model for text.";
  if (isProviderRequestError(error)) {
    const status = Number.isInteger(error.status)
      ? `HTTP ${error.status}. `
      : "";
    return status + providerMessage(error.reason);
  }
  return "OpenCode could not generate a reply.";
}

export async function checkModel(
  client: GenerationClient,
  providerID: string,
  id: string,
  cancel?: AbortSignal,
): Promise<ModelCheckResult> {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const timeout = AbortSignal.timeout(60_000);
  const signal = cancel ? AbortSignal.any([cancel, timeout]) : timeout;
  try {
    signal.throwIfAborted();
    const { text } = await client.experimental.generate.text(
      {
        model: { id, providerID },
        prompt: "Reply with one short sentence saying hello.",
      },
      { signal },
    );
    signal.throwIfAborted();
    const message = safeMessage(text);
    if (message) return { status: "replied", message, elapsed: elapsed() };
    return {
      status: "failed",
      error: "No text reply from the model.",
      elapsed: elapsed(),
    };
  } catch (error) {
    return {
      status: "failed",
      error: failure(error, signal),
      elapsed: elapsed(),
    };
  }
}
