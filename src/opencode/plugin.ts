import { Provider, Plugin } from "@opencode/plugin";
import { Problem } from "../discovery";
import { cached, profiles, idFor } from "../state";
import { modelInfo } from "./model";
import { refresh } from "./refresh";

declare const XCSYNC_ROOT: string;
export default Plugin.define({
  id: "xcsync",
  async setup(ctx) {
    const root = XCSYNC_ROOT;
    let last = "";
    let stopped = false;
    const load = () =>
      profiles(root).map((p) => ({
        p,
        ids: cached(root, p)?.ids ?? [],
      }));
    let list = load();
    await ctx.provider.transform((editor) => {
      const catalog = editor
        .list()
        .flatMap((provider) => [...provider.models.values()]);
      for (const { p, ids } of list) {
        const id = Provider.ID.make(idFor(p.name));
        if (editor.get(id)) continue;
        const picks = p.picks && new Set(p.picks);
        editor.add({
          info: {
            ...Provider.Info.empty(id),
            name: p.name,
            package:
              "@opencode/ai/providers/openai-compatible" +
              (p.protocol === "responses" ? "/responses" : ""),
            settings: { baseURL: p.base },
          },
          // OpenCode can generate by ID for disabled models without listing them in /models.
          models: ids.map((raw) => ({
            ...modelInfo(id, raw, catalog),
            enabled: !picks || picks.has(raw),
          })),
        });
      }
    });
    let busy = false;
    async function update() {
      if (busy || stopped) return;
      busy = true;
      try {
        const next = load(),
          fingerprint = JSON.stringify(next);
        if (last !== fingerprint) {
          list = next;
          await ctx.provider.reload();
          last = fingerprint;
        }
        for (const { p } of list) {
          await refresh(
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
          );
        }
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
