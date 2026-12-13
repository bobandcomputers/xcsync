import { expect, test } from "bun:test";
import { Model, Provider } from "@opencode/plugin";
import { modelInfo } from "../src/opencode/model";

test("xcsync reuses matching OpenCode effort variants and tool capability", () => {
  const variantID = Model.VariantID.make("high");
  const source = {
    ...Model.Info.default(
      Provider.ID.make("openai"),
      Model.ID.make("gpt-6.3-astra"),
    ),
    capabilities: {
      ...Model.Capabilities.default(),
      tools: false,
    },
    variants: [
      {
        id: variantID,
        settings: { reasoningEffort: "high" },
        headers: { "x-source-provider": "unused" },
        body: { sourceOnly: true },
      },
    ],
  };

  const result = modelInfo(
    Provider.ID.make("xcsync-team"),
    "gpt-6.3-astra",
    [source],
  );

  expect(result.variants).toEqual([
    {
      id: variantID,
      settings: { reasoningEffort: "high" },
    },
  ]);
  expect(result.capabilities.tools).toBe(false);
  expect(String(result.providerID)).toBe("xcsync-team");
});

test("unmatched models keep OpenCode defaults and ignore xcsync templates", () => {
  const template = {
    ...Model.Info.default(
      Provider.ID.make("xcsync-other"),
      Model.ID.make("unmatched"),
    ),
    variants: [{ id: Model.VariantID.make("high") }],
  };

  const result = modelInfo(
    Provider.ID.make("xcsync-team"),
    "unmatched",
    [template],
  );

  expect(result.variants).toEqual([]);
  expect(result.capabilities.tools).toBe(true);
});
