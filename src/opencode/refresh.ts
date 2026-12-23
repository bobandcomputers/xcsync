import { discoverModels, Problem } from "../discovery";
import { cached, saveCatalog, type Profile } from "../state";

export async function refresh(
  root: string,
  p: Profile,
  getKey: () => Promise<string>,
  stopped = () => false,
) {
  const old = cached(root, p);
  if (!p.minutes || Date.now() - (old?.attempt ?? 0) < p.minutes * 60000)
    return;
  const current = () => !stopped() && cached(root, p)?.attempt === old?.attempt;
  try {
    const models = await discoverModels(
      p.base,
      await getKey(),
      p.protocol,
      stopped,
    );
    if (current()) saveCatalog(root, p, models);
  } catch (e) {
    if (old && current())
      saveCatalog(
        root,
        p,
        old,
        e instanceof Problem ? e.message : "Refresh failed.",
      );
  }
}
