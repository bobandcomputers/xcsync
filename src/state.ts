import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { Problem, endpoint, inventory } from "./discovery";

export type Profile = {
  name: string;
  base: string;
  credential: string;
  minutes: number;
  picks: string[] | null;
  protocol: "chat" | "responses";
};
export type Catalog = {
  ids: string[];
  checked: number;
  error?: string;
  attempt: number;
};
export const idFor = (name: string) => "xcsync-" + name;
export function visible(profile: Profile, ids: string[]) {
  const picks = profile.picks;
  return picks ? ids.filter((id) => picks.includes(id)) : ids;
}
export function write(path: string, data: string) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const temp = path + "." + crypto.randomUUID() + ".tmp";
  try {
    writeFileSync(temp, data, { flag: "wx", mode: 0o600 });
    renameSync(temp, path);
  } finally {
    rmSync(temp, { force: true });
  }
}
export function profiles(root: string, file = "profiles.json"): Profile[] {
  const path = join(root, file);
  if (!existsSync(path)) return [];
  try {
    const all = JSON.parse(readFileSync(path, "utf8")) as Profile[];
    for (const p of all) {
      if (
        !/^[a-z0-9][a-z0-9_-]{0,47}$/.test(p.name) ||
        endpoint(p.base) !== p.base ||
        !p.credential ||
        ![0, 5, 15, 30, 60].includes(p.minutes) ||
        !["chat", "responses"].includes(p.protocol)
      )
        throw Error();
      if (p.picks !== null) inventory(p.picks);
    }
    return all;
  } catch {
    throw new Problem("Cannot read the xcsync profile file. Check " + path);
  }
}
export function cacheFile(root: string, p: Profile) {
  return join(root, "cache", encodeURIComponent(p.credential) + ".json");
}
export function cached(root: string, p: Profile): Catalog | undefined {
  try {
    const c = JSON.parse(readFileSync(cacheFile(root, p), "utf8"));
    return { ...c, ids: inventory(c.ids) };
  } catch {
    return undefined;
  }
}
export function saveCatalog(
  root: string,
  p: Profile,
  ids: string[],
  error?: string,
) {
  const now = Date.now();
  write(
    cacheFile(root, p),
    JSON.stringify({
      ids,
      attempt: now,
      checked: error ? (cached(root, p)?.checked ?? 0) : now,
      error,
    }),
  );
}
