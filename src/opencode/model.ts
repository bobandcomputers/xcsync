import { Model } from "@opencode/plugin";

export function modelInfo(
  providerID: Model.Info["providerID"],
  raw: string,
  catalog: readonly Model.Info[],
): Model.Info {
  const id = Model.ID.make(raw);
  const fallback = Model.Info.default(providerID, id);
  const matches = catalog.filter(
    (model) =>
      !String(model.providerID).startsWith("xcsync-") &&
      (model.modelID === id || model.id === id),
  );
  const source =
    matches.find((model) => model.modelID === id && model.variants.length > 0) ??
    matches.find((model) => model.id === id && model.variants.length > 0) ??
    matches[0];

  if (!source) return fallback;

  return {
    ...fallback,
    capabilities: {
      ...fallback.capabilities,
      tools: source.capabilities.tools,
    },
    variants: source.variants.map(({ id, settings }) => ({
      id,
      ...(settings ? { settings: { ...settings } } : {}),
    })),
  };
}
