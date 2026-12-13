import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { cached, cacheFile, write, type Profile } from "../src/state";
import { refresh } from "../src/opencode/refresh";

test("refresh retains cached models on failure and restores picks on recovery", async () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-"));
  let down = true;
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () =>
      down
        ? new Response("offline", { status: 503 })
        : Response.json({ data: ["new"] }),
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
    expect(cached(root, p)).toMatchObject({ ids: ["old"], checked: 42 });
    expect(cached(root, p)?.error).toContain("503");
    down = false;
    await refresh(root, p, async () => "mock");
    expect(cached(root, p)?.ids).toEqual(["old"]);
    expire();
    await refresh(root, p, async () => "mock");
    expect(cached(root, p)?.ids).toEqual(["new"]);
    expect(cached(root, p)?.error).toBeUndefined();
  } finally {
    server.stop(true);
    rmSync(root, { recursive: true, force: true });
  }
});
