import { metadata, type Metadata } from "./metadata";
import type { ModelDetails } from "./opencode/model";

export const labels: Record<keyof Metadata, string> = {
  tools: "Tool calling",
  type: "Model type",
  input: "Input modalities",
  output: "Output modalities",
  temperature: "Temperature",
  reasoning: "Reasoning",
  efforts: "Reasoning efforts",
  structuredOutput: "Structured output",
  context: "Context window",
  maxInput: "Max input tokens",
  maxOutput: "Max output tokens",
  family: "Family",
  released: "Release date",
  inputPrice: "Input price",
  outputPrice: "Output price",
  cacheRead: "Cache read price",
  cacheWrite: "Cache write price",
};

export const fields = Object.keys(labels) as (keyof Metadata)[];

export const prices = new Set<keyof Metadata>([
  "inputPrice",
  "outputPrice",
  "cacheRead",
  "cacheWrite",
]);

export function parseSetting(field: keyof Metadata, raw: string) {
  const text = raw.trim();
  if (field === "released" && !/^\d{4}-\d\d-\d\d$/.test(text)) return;
  const value = metadata({
    [field]: /^\d+$/.test(text) && field !== "family" ? Number(text) : text,
  })[field];
  if (
    field === "released" &&
    value !== undefined &&
    displayValue(field, value) !== text
  )
    return;
  return value;
}

export function displayValue(
  field: keyof Metadata,
  value: Metadata[keyof Metadata],
) {
  if (value === undefined) return "unknown";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) return value.join(", ") || "none";
  if (field === "released") return new Date(value).toISOString().slice(0, 10);
  if (prices.has(field)) return `$${value} per million tokens`;
  return String(value);
}

export function describeModel({
  values,
  sources,
  matches,
  verification,
}: ModelDetails) {
  const lines = fields.map((field) => {
    const source = sources[field];
    const value = displayValue(field, values[field]);
    return `${labels[field]}: ${value}${source ? ` (${source})` : ""}`;
  });
  for (const kind of ["exact", "alias"] as const) {
    if (Object.values(sources).includes(kind))
      lines.push(`OpenCode ${kind} match: ${matches[kind]}`);
  }
  if (!verification || verification.status === "untested")
    lines.push("Tool test: untested");
  else {
    const result = `${verification.toolCall ? "call received" : "no call"}, ${verification.roundTrip ? "round trip completed" : "no round trip"}`;
    const checked = new Date(verification.checked).toLocaleString();
    lines.push(
      verification.stale
        ? `Tool test: needs re-verification (last result ${verification.status}: ${result}; checked ${checked})`
        : `Tool test: ${verification.status} (${result}; checked ${checked})`,
    );
  }
  return lines.join("\n");
}
