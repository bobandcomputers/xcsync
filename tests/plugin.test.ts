import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  cached,
  cacheFile,
  profiles,
  setOverride,
  write,
  type Profile,
} from "../src/state";
import { refresh } from "../src/opencode/refresh";
import { readFileSync } from "node:fs";

test("profiles keep valid overrides for unavailable IDs and reset one field at a time", () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-"));
  const original: Profile = {
    name: "work",
    base: "https://example.org",
    credential: "test",
    minutes: 0,
    protocol: "responses",
    picks: ["org/old"],
  };
  try {
    const save = (profile: unknown) =>
      write(join(root, "profiles.json"), JSON.stringify([profile]));
    save(original);
    expect(profiles(root)).toEqual([original]);
    save({
      ...original,
      overrides: {
        "org/old": {
          tools: false,
          context: 4096,
          input: ["text", "unknown"],
          maxOutput: -1,
          headers: { Authorization: "private" },
        },
        other: { tools: "false", type: "invalid" },
        "bad\n": { tools: true },
      },
    });
    const p = profiles(root)[0]!;
    expect(p.overrides).toEqual({
      "org/old": { tools: false, context: 4096, input: ["text"] },
    });
    setOverride(p, "org/old", "tools", undefined);
    setOverride(p, "other", "temperature", false);
    save({ ...p, credential: "replacement" });
    expect(profiles(root)[0]).toEqual({
      ...original,
      credential: "replacement",
      overrides: {
        "org/old": { context: 4096, input: ["text"] },
        other: { temperature: false },
      },
    });
    setOverride(p, "other", "temperature", undefined);
    expect(p.overrides?.other).toBeUndefined();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("native Anthropic profiles use the Anthropic OpenCode adapter", () => {
  const plugin = readFileSync(
    new URL("../src/opencode/plugin.ts", import.meta.url),
    "utf8",
  );
  expect(plugin).toContain('"@opencode/ai/providers/anthropic"');
});

test("refresh retains cached models on failure and restores picks on recovery", async () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-"));
  let down = true;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () =>
      down
        ? new Response("offline", { status: 503 })
        : Response.json({
            data: [{ id: "new", tool_call: false, context_length: 8192 }],
          }),
  });
  const p: Profile = {
    name: "team",
    base: server.url.origin,
    credential: "test",
    minutes: 5,
    protocol: "chat",
    picks: ["new"],
  };
  try {
    const expire = () =>
      write(
        cacheFile(root, p),
        JSON.stringify({ ids: ["old"], attempt: 0, checked: 42 }),
      );
    expire();
    await refresh(root, p, async () => "mock");
    expect(cached(root, p)).toMatchObject({
      ids: ["old"],
      metadata: {},
      checked: 42,
    });
    expect(cached(root, p)?.error).toContain("503");
    down = false;
    await refresh(root, p, async () => "mock");
    expect(cached(root, p)?.ids).toEqual(["old"]);
    expire();
    await refresh(root, p, async () => "mock");
    expect(cached(root, p)?.ids).toEqual(["new"]);
    expect(cached(root, p)?.error).toBeUndefined();
    const good = cached(root, p)!;
    expect(good.metadata).toEqual({ new: { tools: false, context: 8192 } });
    down = true;
    write(cacheFile(root, p), JSON.stringify({ ...good, attempt: 0 }));
    await refresh(root, p, async () => "mock");
    expect(cached(root, p)).toMatchObject({
      metadata: good.metadata,
      checked: good.checked,
    });
    expect(cached(root, p)?.error).toContain("503");
  } finally {
    server.stop(true);
    rmSync(root, { recursive: true, force: true });
  }
});
