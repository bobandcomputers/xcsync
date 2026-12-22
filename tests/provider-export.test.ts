import { expect, test } from "bun:test";
import { providerExport } from "../src/provider-export";
import type { Catalog, Profile, ToolCheck } from "../src/state";

test("exports provider credentials, configuration, catalog, and tool checks", () => {
  const profile: Profile = {
    name: "work",
    base: "https://api.example.com/v1",
    credential: "credential-id",
    minutes: 15,
    picks: null,
    modelRules: { include: ["org/*"], exclude: ["*-preview"] },
    protocol: "responses",
    overrides: { "org/model": { tools: true } },
  };
  const catalog: Catalog = {
    ids: ["org/model"],
    metadata: { "org/model": { type: "chat" } },
    checked: 100,
    attempt: 110,
  };
  const checks: Record<string, ToolCheck> = {
    "org/model": {
      status: "passed",
      checked: 120,
      elapsed: 25,
      toolCall: true,
      roundTrip: true,
    },
  };

  expect(providerExport(profile, "secret-key", catalog, checks)).toEqual({
    format: "xcsync-provider-export",
    formatVersion: 1,
    provider: {
      name: "work",
      providerID: "xcsync-work",
      credentialID: "credential-id",
      baseURL: "https://api.example.com/v1",
      apiKey: "secret-key",
      protocol: "responses",
      refreshMinutes: 15,
      picks: null,
      modelRules: { include: ["org/*"], exclude: ["*-preview"] },
      overrides: { "org/model": { tools: true } },
      catalog,
      toolChecks: checks,
    },
  });
});
