import { idFor, type Catalog, type Profile, type ToolCheck } from "./state";

export function providerExport(
  profile: Profile,
  apiKey: string,
  catalog: Catalog | undefined,
  checks: Record<string, ToolCheck>,
) {
  return {
    format: "xcsync-provider-export",
    formatVersion: 1,
    provider: {
      name: profile.name,
      providerID: idFor(profile.name),
      credentialID: profile.credential,
      baseURL: profile.base,
      apiKey,
      protocol: profile.protocol,
      refreshMinutes: profile.minutes,
      picks: profile.picks,
      modelRules: profile.modelRules ?? null,
      overrides: profile.overrides ?? {},
      catalog: catalog ?? null,
      toolChecks: checks,
    },
  };
}
