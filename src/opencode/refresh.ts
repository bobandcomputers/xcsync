import { discover, Problem } from "../discovery";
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
    const ids = await discover(p.base, await getKey());
    if (current()) saveCatalog(root, p, ids);
  } catch (e) {
    if (old && current())
      saveCatalog(
        root,
        p,
        old.ids,
        e instanceof Problem ? e.message : "Refresh failed.",
      );
  }
}
