import { metadata, type Metadata } from "./metadata";

export class Problem extends Error {}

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

export function inventory(body: unknown): string[] {
  const result = modelInventory(body);
  return result.ids.filter(
    (id) => (result.metadata[id]?.type ?? "chat") === "chat",
  );
}

export async function discoverModels(base: string, key: string) {
  const url = endpoint(base) + "/models";
  if (!key || /[^!-~]/.test(key))
    throw new Problem("Enter a valid API key without spaces.");
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { authorization: `Bearer ${key}`, accept: "application/json" },
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Problem(
      "Could not reach /models. Check your connection and the base URL.",
    );
  }
  if (!response.ok) {
    const code = response.status;
    throw new Problem(
      `HTTP ${code}. ` +
        ([401, 403].includes(code)
          ? "Check the API key and its permissions."
          : code === 429
            ? "Rate limited. Try later."
            : code < 400
              ? "Use the final URL. Redirects are blocked."
              : "Check the API base URL and provider status."),
    );
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Problem("Expected JSON from /models.");
  }
  return modelInventory(body);
}

export async function discover(base: string, key: string) {
  const result = await discoverModels(base, key);
  return result.ids.filter(
    (id) => (result.metadata[id]?.type ?? "chat") === "chat",
  );
}
