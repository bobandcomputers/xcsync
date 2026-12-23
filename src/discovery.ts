import { metadata, type Metadata } from "./metadata";

export class Problem extends Error {}

export type RequestProtocol = "chat" | "responses" | "anthropic";

class RetryableProblem extends Problem {
  constructor(
    message: string,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

const retryDelays = [250, 750] as const;
const maxRetryAfterMs = 10_000;

function retryAfterMilliseconds(value: string | null) {
  const header = value?.trim();
  if (!header) return undefined;
  const seconds = Number(header);
  const retryAt = Number.isFinite(seconds)
    ? Date.now() + seconds * 1000
    : Date.parse(header);
  if (!Number.isFinite(retryAt)) return undefined;
  return Math.max(0, retryAt - Date.now());
}

export function endpoint(input: string) {
  const url = URL.parse(input.trim());
  if (
    !url ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
  )
    throw new Problem(
      "Enter an HTTPS base URL without credentials, query or fragment. HTTP works on localhost.",
    );
  return url.href.replace(/\/+$/, "").replace(/\/models$/, "");
}

export type Inventory = { ids: string[]; metadata: Record<string, Metadata> };

export function validID(id: unknown): id is string {
  return (
    typeof id === "string" &&
    id.length > 0 &&
    id.length <= 512 &&
    !/[\p{C}\p{Zl}\p{Zp}#{}]/u.test(id) &&
    id === id.trim() &&
    !["__proto__", "prototype", "constructor"].includes(id)
  );
}

export function modelInventory(body: unknown): Inventory {
  const items = Array.isArray(body) ? body : (body as { data?: unknown })?.data;
  if (
    !Array.isArray(items) ||
    (body as { has_more?: unknown }).has_more ||
    (body as { next?: unknown }).next
  )
    throw new Problem(
      "Expected a complete OpenAI model list. Check the base URL and pagination.",
    );
  const ids = new Set<string>();
  const fields = new Map<string, Metadata>();
  for (const item of items) {
    const id = typeof item === "string" ? item : item?.id;
    if (!validID(id)) throw new Problem("Invalid model ID in the response.");
    ids.add(id);
    if (typeof item !== "string") {
      const info = metadata(item);
      if (Object.keys(info).length)
        fields.set(id, { ...fields.get(id), ...info });
    }
  }
  if (!ids.size)
    throw new Problem("No models returned. Keeping the last successful list.");
  return { ids: [...ids].sort(), metadata: Object.fromEntries(fields) };
}

export function anthropicModelInventory(body: unknown): Inventory {
  const items = (body as { data?: unknown })?.data;
  if (!Array.isArray(items))
    throw new Problem("Expected an Anthropic model list. Check the base URL.");
  const ids = new Set<string>();
  const fields = new Map<string, Metadata>();
  for (const item of items) {
    const id = item?.id;
    if (!validID(id)) throw new Problem("Invalid model ID in the response.");
    ids.add(id);
    const value = item as {
      max_tokens?: unknown;
      created_at?: unknown;
    };
    const info = metadata({
      type: "chat",
      max_output_tokens: value.max_tokens,
      created: value.created_at,
    });
    if (Object.keys(info).length) fields.set(id, info);
  }
  if (!ids.size)
    throw new Problem("No models returned. Keeping the last successful list.");
  return { ids: [...ids].sort(), metadata: Object.fromEntries(fields) };
}

export function inventory(body: unknown): string[] {
  const result = modelInventory(body);
  return result.ids.filter(
    (id) => (result.metadata[id]?.type ?? "chat") === "chat",
  );
}

async function discoverModelsOnce(
  base: string,
  key: string,
  protocol: RequestProtocol,
) {
  const nativeAnthropic = protocol === "anthropic";
  const headers: Record<string, string> = nativeAnthropic
    ? {
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        accept: "application/json",
      }
    : { authorization: `Bearer ${key}`, accept: "application/json" };
  let next: string | undefined;
  let result: Inventory | undefined;
  do {
    const url = new URL(endpoint(base) + "/models");
    if (next) url.searchParams.set("after_id", next);
    let response: Response;
    try {
      response = await fetch(url, {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
    } catch {
      throw new RetryableProblem(
        "Could not reach /models. Check your connection and the base URL.",
      );
    }
    if (!response.ok) {
      const code = response.status;
      const message =
        `HTTP ${code}. ` +
        ([401, 403].includes(code)
          ? "Check the API key and its permissions."
          : code === 429
            ? "Rate limited. Try later."
            : code < 400
              ? "Use the final URL. Redirects are blocked."
              : "Check the API base URL and provider status.");
      if ([408, 425, 429].includes(code) || code >= 500)
        throw new RetryableProblem(
          message,
          retryAfterMilliseconds(response.headers.get("retry-after")),
        );
      throw new Problem(message);
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new Problem("Expected JSON from /models.");
    }
    const rawItems = (body as { data?: unknown }).data;
    const page = nativeAnthropic
      ? anthropicModelInventory(body)
      : modelInventory(body);
    if (!result) result = page;
    else {
      result = {
        ids: [...new Set([...result.ids, ...page.ids])].sort(),
        metadata: { ...result.metadata, ...page.metadata },
      };
    }
    const pageBody = body as { has_more?: unknown; last_id?: unknown };
    const cursor =
      pageBody.last_id ??
      (Array.isArray(rawItems) ? rawItems.at(-1)?.id : undefined);
    next =
      nativeAnthropic && pageBody.has_more === true && validID(cursor)
        ? cursor
        : undefined;
    if (pageBody.has_more === true && !next)
      throw new Problem("Anthropic returned a page without a next model ID.");
  } while (next);
  return result!;
}

export async function discoverModels(
  base: string,
  key: string,
  protocolOrStopped: RequestProtocol | (() => boolean) = "chat",
  stopped = () => false,
) {
  const protocol =
    typeof protocolOrStopped === "function" ? "chat" : protocolOrStopped;
  if (typeof protocolOrStopped === "function") stopped = protocolOrStopped;
  if (!key || /[^!-~]/.test(key))
    throw new Problem("Enter a valid API key without spaces.");
  let retries = 0;
  while (true) {
    try {
      return await discoverModelsOnce(base, key, protocol);
    } catch (error) {
      if (!(error instanceof RetryableProblem) || stopped()) throw error;
      if (retries >= retryDelays.length)
        throw new Problem(`${error.message} Failed after 3 attempts.`);
      const delay = error.retryAfterMs ?? retryDelays[retries]!;
      if (delay > maxRetryAfterMs)
        throw new Problem(
          `${error.message} Retry-After exceeds this refresh window; the next sync will try again.`,
        );
      await Bun.sleep(delay);
      retries++;
      if (stopped()) throw error;
    }
  }
}

export async function discover(
  base: string,
  key: string,
  protocol: RequestProtocol = "chat",
) {
  const result = await discoverModels(base, key, protocol);
  return result.ids.filter(
    (id) => (result.metadata[id]?.type ?? "chat") === "chat",
  );
}
