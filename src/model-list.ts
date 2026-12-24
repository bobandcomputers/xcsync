import { supportsTextReply } from "./metadata";
import type { ModelDetails } from "./opencode/model";
import type { ReplyCheck } from "./state";

export type ModelProviderSource = {
  name: string;
  ids: readonly string[];
  replies?: Record<string, ReplyCheck>;
};

export type ModelProviders = {
  name: string;
  lastCheck: (ReplyCheck & { provider: string }) | null;
  providerCount: number;
  providers: string[];
};

export function textModelIDs(
  details: Record<string, ModelDetails>,
  ids = Object.keys(details),
) {
  return ids.filter((id) => {
    const values = details[id]?.values;
    return values && supportsTextReply(values);
  });
}

export function modelsByProvider(
  sources: readonly ModelProviderSource[],
  order: "name" | "providerCount" = "name",
): ModelProviders[] {
  const models = new Map<
    string,
    { names: Set<string>; lastCheck: ModelProviders["lastCheck"] }
  >();
  for (const source of sources) {
    for (const id of source.ids) {
      const model = models.get(id) ?? {
        names: new Set<string>(),
        lastCheck: null,
      };
      model.names.add(source.name);
      const check = source.replies?.[id];
      if (
        check &&
        (!model.lastCheck ||
          check.checked > model.lastCheck.checked ||
          (check.checked === model.lastCheck.checked &&
            source.name.localeCompare(model.lastCheck.provider) < 0))
      )
        model.lastCheck = { ...check, provider: source.name };
      models.set(id, model);
    }
  }
  return [...models.entries()]
    .map(([name, { names, lastCheck }]) => ({
      name,
      lastCheck,
      providerCount: names.size,
      providers: [...names].sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => {
      if (order === "providerCount" && a.providerCount !== b.providerCount)
        return b.providerCount - a.providerCount;
      return a.name.localeCompare(b.name);
    });
}

export function providerModelRows(
  models: readonly ModelProviders[],
  provider: string,
  enabled: readonly string[],
) {
  const selected = new Set(enabled);
  return models
    .filter((model) => model.providers.includes(provider))
    .map((model) => ({ ...model, enabled: selected.has(model.name) }));
}
