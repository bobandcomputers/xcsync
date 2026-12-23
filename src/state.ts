import {
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  existsSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import {
  Problem,
  endpoint,
  inventory,
  validID,
  type RequestProtocol,
  type Inventory,
} from "./discovery";
import { metadata, record, type Metadata } from "./metadata";

export type Profile = {
  name: string;
  base: string;
  credential: string;
  minutes: number;
  picks: string[] | null;
  modelRules?: ModelRules;
  protocol: RequestProtocol;
  overrides?: Record<string, Metadata>;
};

export type ModelRules = {
  include: string[];
  exclude: string[];
};

export type ReplyCheck = {
  status: "replied" | "failed";
  checked: number;
};

export type ToolCheck = {
  status: "untested" | "passed" | "failed";
  checked: number;
  elapsed: number;
  toolCall: boolean;
  roundTrip: boolean;
  error?: string;
  connection?: {
    base: string;
    credential: string;
    protocol: Profile["protocol"];
  };
  stale?: boolean;
};

export function setOverride<K extends keyof Metadata>(
  p: Profile,
  id: string,
  field: K,
  value: Metadata[K],
) {
  if (!validID(id)) throw new Problem("Invalid model ID.");
  const overrides = (p.overrides ??= Object.create(null));
  const fields = metadata({ ...overrides[id], [field]: value });
  if (value !== undefined && fields[field] === undefined)
    throw new Problem("Invalid model setting.");
  if (Object.keys(fields).length) overrides[id] = fields;
  else delete overrides[id];
  if (!Object.keys(overrides).length) delete p.overrides;
}
export type Catalog = Inventory & {
  checked: number;
  error?: string;
  attempt: number;
};
export const idFor = (name: string) => "xcsync-" + name;
export function validModelPattern(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 512 &&
    value === value.trim() &&
    validID(value.replaceAll("*", "x"))
  );
}
function compileModelPattern(pattern: string) {
  const source = pattern
    .split("*")
    .map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  const match = new RegExp(`^${source}$`);
  return (id: string) =>
    match.test(id) ||
    (!pattern.includes("/") && match.test(id.slice(id.lastIndexOf("/") + 1)));
}
export function visible(profile: Profile, ids: string[]) {
  if (profile.modelRules) {
    const include = profile.modelRules.include.map(compileModelPattern);
    const exclude = profile.modelRules.exclude.map(compileModelPattern);
    return ids.filter(
      (id) =>
        (!include.length || include.some((matches) => matches(id))) &&
        !exclude.some((matches) => matches(id)),
    );
  }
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

function settings(root: string) {
  const path = join(root, "settings.json");
  if (!existsSync(path)) return {};
  try {
    return record(JSON.parse(readFileSync(path, "utf8")));
  } catch {
    return {};
  }
}

export function openCodeDefaultsVisible(root: string) {
  return settings(root).showOpenCodeDefaults !== false;
}

export function setOpenCodeDefaultsVisible(root: string, visible: boolean) {
  write(
    join(root, "settings.json"),
    JSON.stringify(
      { ...settings(root), showOpenCodeDefaults: visible },
      null,
      2,
    ),
  );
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
        !["chat", "responses", "anthropic"].includes(p.protocol)
      )
        throw Error();
      if (p.picks !== null) inventory(p.picks);
      if (p.modelRules !== undefined) {
        const rules = record(p.modelRules);
        if (
          !Array.isArray(rules.include) ||
          !rules.include.every(validModelPattern) ||
          !Array.isArray(rules.exclude) ||
          !rules.exclude.every(validModelPattern)
        )
          throw Error();
        p.modelRules = {
          include: [...new Set(rules.include)],
          exclude: [...new Set(rules.exclude)],
        };
        if (!p.modelRules.include.length && !p.modelRules.exclude.length)
          delete p.modelRules;
      }
      if (p.overrides !== undefined) {
        const saved = record(p.overrides);
        const overrides: Record<string, Metadata> = Object.create(null);
        for (const [id, value] of Object.entries(saved)) {
          if (!validID(id)) continue;
          const fields = metadata(value);
          if (Object.keys(fields).length) overrides[id] = fields;
        }
        if (Object.keys(overrides).length) p.overrides = overrides;
        else delete p.overrides;
      }
    }
    return all;
  } catch {
    throw new Problem("Cannot read the xcsync profile file. Check " + path);
  }
}
function readBases(root: string): string[] {
  const path = join(root, "bases.json");
  if (!existsSync(path)) return [];
  try {
    const saved = JSON.parse(readFileSync(path, "utf8")) as unknown;
    if (!Array.isArray(saved)) throw Error();
    return [
      ...new Set(
        saved.map((base) => {
          if (typeof base !== "string" || endpoint(base) !== base)
            throw Error();
          return base;
        }),
      ),
    ];
  } catch {
    throw new Problem("Cannot read saved API base URLs. Check " + path);
  }
}
export function knownBases(root: string, all: Profile[]) {
  return [
    ...new Set([
      ...readBases(root),
      ...all.toReversed().map((profile) => profile.base),
    ]),
  ];
}
export function rememberBase(root: string, base: string, all: Profile[]) {
  const recent = endpoint(base);
  const saved = knownBases(root, all);
  write(
    join(root, "bases.json"),
    JSON.stringify(
      [recent, ...saved.filter((value) => value !== recent)],
      null,
      2,
    ),
  );
}
export function cacheFile(root: string, p: Profile) {
  return join(root, "cache", encodeURIComponent(p.credential) + ".json");
}

export function replyCheckFile(root: string, p: Profile) {
  return join(root, "replies", encodeURIComponent(p.name) + ".json");
}

export function replyChecks(
  root: string,
  p: Profile,
): Record<string, ReplyCheck> {
  const checks: Record<string, ReplyCheck> = Object.create(null);
  let saved: Record<string, unknown>;
  try {
    saved = record(JSON.parse(readFileSync(replyCheckFile(root, p), "utf8")));
  } catch {
    return checks;
  }
  if (
    saved.credential !== p.credential ||
    saved.base !== p.base ||
    saved.protocol !== p.protocol
  )
    return checks;
  for (const [id, value] of Object.entries(record(saved.checks))) {
    const { status, checked } = record(value);
    if (
      validID(id) &&
      (status === "replied" || status === "failed") &&
      typeof checked === "number" &&
      Number.isSafeInteger(checked) &&
      checked > 0
    )
      checks[id] = { status, checked };
  }
  return checks;
}

export function saveReplyCheck(
  root: string,
  p: Profile,
  id: string,
  status: ReplyCheck["status"],
) {
  if (!validID(id)) throw new Problem("Invalid model ID.");
  const checks = replyChecks(root, p);
  checks[id] = { status, checked: Date.now() };
  const { credential, base, protocol } = p;
  write(
    replyCheckFile(root, p),
    JSON.stringify({ credential, base, protocol, checks }),
  );
}

export function toolCheckFile(root: string, p: Profile) {
  return join(root, "checks", encodeURIComponent(p.name) + ".json");
}

function validToolCheck(value: unknown): value is ToolCheck {
  const check = record(value);
  const connection = record(check.connection);
  return (
    (check.status === "untested" ||
      check.status === "passed" ||
      check.status === "failed") &&
    typeof check.checked === "number" &&
    Number.isSafeInteger(check.checked) &&
    check.checked > 0 &&
    typeof check.elapsed === "number" &&
    Number.isSafeInteger(check.elapsed) &&
    check.elapsed >= 0 &&
    typeof check.toolCall === "boolean" &&
    typeof check.roundTrip === "boolean" &&
    (check.error === undefined || typeof check.error === "string") &&
    (check.stale === undefined || typeof check.stale === "boolean") &&
    (check.connection === undefined ||
      (typeof connection.base === "string" &&
        typeof connection.credential === "string" &&
        ["chat", "responses", "anthropic"].includes(
          String(connection.protocol),
        )))
  );
}

export function toolChecks(
  root: string,
  p: Profile,
): Record<string, ToolCheck> {
  try {
    const saved = record(
      JSON.parse(readFileSync(toolCheckFile(root, p), "utf8")),
    );
    const checks: Record<string, ToolCheck> = Object.create(null);
    for (const [id, value] of Object.entries(saved)) {
      if (!validID(id) || !validToolCheck(value)) continue;
      const sameConnection =
        value.connection?.base === p.base &&
        value.connection.credential === p.credential &&
        value.connection.protocol === p.protocol;
      checks[id] = {
        ...value,
        stale:
          value.status !== "untested" && (!value.connection || !sameConnection),
      };
    }
    return checks;
  } catch {
    return Object.create(null);
  }
}

export function saveToolCheck(
  root: string,
  p: Profile,
  id: string,
  check: ToolCheck,
) {
  if (!validID(id) || !validToolCheck(check))
    throw new Problem("Invalid tool check.");
  const checks = toolChecks(root, p);
  checks[id] = {
    ...check,
    connection: {
      base: p.base,
      credential: p.credential,
      protocol: p.protocol,
    },
    stale: false,
  };
  write(toolCheckFile(root, p), JSON.stringify(checks, null, 2));
}

export function cached(root: string, p: Profile): Catalog | undefined {
  try {
    const c = JSON.parse(readFileSync(cacheFile(root, p), "utf8"));
    const ids = inventory(c.ids);
    const saved = record(c.metadata);
    const fields: Record<string, Metadata> = Object.create(null);
    for (const id of ids) {
      if (Object.hasOwn(saved, id)) fields[id] = metadata(saved[id]);
    }
    return {
      ids,
      metadata: fields,
      checked: c.checked,
      attempt: c.attempt,
      error: c.error,
    };
  } catch {
    return undefined;
  }
}
export function saveCatalog(
  root: string,
  p: Profile,
  { ids, metadata }: Inventory,
  error?: string,
) {
  const now = Date.now();
  write(
    cacheFile(root, p),
    JSON.stringify({
      ids,
      metadata,
      attempt: now,
      checked: error ? (cached(root, p)?.checked ?? 0) : now,
      error,
    }),
  );
  const checks = toolChecks(root, p);
  let changed = false;
  for (const id of ids) {
    if (checks[id]) continue;
    checks[id] = {
      status: "untested",
      checked: now,
      elapsed: 0,
      toolCall: false,
      roundTrip: false,
    };
    changed = true;
  }
  if (changed) write(toolCheckFile(root, p), JSON.stringify(checks, null, 2));
}
