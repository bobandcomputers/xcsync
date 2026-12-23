import { Provider, Plugin, Rpc } from "@opencode/plugin";
import { Problem } from "../discovery";
import { mapLimit } from "../concurrency";
import {
  cached,
  idFor,
  openCodeDefaultsVisible,
  profiles,
  toolChecks,
  visible,
} from "../state";
import { indexCatalog, resolveModel, type ModelDetails } from "./model";
import { refresh } from "./refresh";

declare const XCSYNC_ROOT: string;
declare const XCSYNC_VERSION: string;
const inspection = Rpc.define({
  id: "xcsync",
  methods: {
    models: {
      input: {
        type: "object",
        properties: { providerID: { type: "string" } },
        required: ["providerID"],
        additionalProperties: false,
      },
      output: { type: "object", additionalProperties: { type: "object" } },
    },
    diagnostics: {
      input: {
        type: "object",
        properties: {},
        required: [],
        additionalProperties: false,
      },
      output: { type: "object", additionalProperties: true },
    },
  },
  events: {},
});

export default Plugin.define({
  id: "xcsync",
  async setup(ctx) {
    const root = XCSYNC_ROOT;
    let stopped = false;
    const load = () =>
      profiles(root).map((p) => {
        const { ids = [], metadata = {} } = cached(root, p) ?? {};
        return { p, ids, metadata, checks: toolChecks(root, p) };
      });
    let list = load();
    let showDefaults = openCodeDefaultsVisible(root);
    let last = { providers: JSON.stringify(list), showDefaults };
    const details = new Map<string, Record<string, ModelDetails>>();
    await ctx.provider.transform((editor) => {
      const catalog = indexCatalog(
        editor.list().flatMap((provider) => [...provider.models.values()]),
      );
      details.clear();
      for (const { p, ids, metadata, checks } of list) {
        const id = Provider.ID.make(idFor(p.name));
        if (editor.get(id)) continue;
        const enabled = new Set(visible(p, ids));
        const models: Record<string, ModelDetails> = Object.create(null);
        editor.add({
          info: {
            ...Provider.Info.empty(id),
            name: p.name,
            package:
              p.protocol === "anthropic"
                ? "@opencode/ai/providers/anthropic"
                : "@opencode/ai/providers/openai-compatible" +
                  (p.protocol === "responses" ? "/responses" : ""),
            settings: { baseURL: p.base },
          },
          // OpenCode can generate by ID for disabled models without listing them in /models.
          models: ids.map((raw) => {
            const model = resolveModel(
              id,
              raw,
              catalog,
              metadata[raw],
              p.overrides?.[raw],
              checks[raw],
            );
            models[raw] = model.details;
            return { ...model.info, enabled: enabled.has(raw) };
          }),
        });
        details.set(id, models);
      }
    });
    await ctx.model.transform((editor) => {
      // OpenCode replays transforms on a fresh list. Skipping ours preserves earlier filters.
      if (showDefaults || !list.length) return;
      for (const { providerID, id, enabled } of editor.list()) {
        if (!enabled || details.has(providerID)) continue;
        editor.update(providerID, id, (model) => {
          model.enabled = false;
        });
      }
    });
    await ctx.rpc.register(inspection, {
      async models(input) {
        const { providerID } = input as { providerID: string };
        return details.get(providerID) ?? {};
      },
      async diagnostics() {
        return {
          version: XCSYNC_VERSION,
          root,
          providers: list.map(({ p, ids }) => ({
            id: idFor(p.name),
            name: p.name,
            ids,
          })),
        };
      },
    });
    let busy = false;
    async function update() {
      if (busy || stopped) return;
      busy = true;
      try {
        const next = load();
        const providers = JSON.stringify(next);
        showDefaults = openCodeDefaultsVisible(root);
        if (last.providers !== providers) {
          list = next;
          await ctx.provider.reload();
        } else if (last.showDefaults !== showDefaults) {
          await ctx.model.reload();
        }
        last = { providers, showDefaults };
        await mapLimit(list, 3, ({ p }) =>
          refresh(
            root,
            p,
            async () => {
              const connection = await ctx.integration.connection.active(
                idFor(p.name),
              );
              if (
                connection?.type !== "credential" ||
                connection.id !== p.credential
              )
                throw new Problem("Check the active account in OpenCode.");
              const auth = await ctx.integration.connection.resolve(connection);
              if (auth?.type !== "key" || auth.metadata?.base !== p.base)
                throw new Problem("Reconnect this account.");
              return auth.key;
            },
            () => stopped,
          ),
        );
      } finally {
        busy = false;
      }
    }
    const timer = setInterval(() => void update().catch(() => {}), 3000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  },
});
