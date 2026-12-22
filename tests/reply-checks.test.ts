import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  replyCheckFile,
  replyChecks,
  saveCatalog,
  saveReplyCheck,
  saveToolCheck,
  write,
  type Profile,
} from "../src/state";

const p: Profile = {
  name: "work",
  base: "https://example.org",
  credential: "account-id",
  minutes: 0,
  picks: null,
  protocol: "chat",
};

test("reply results survive syncs, replace earlier outcomes and stay scoped to the connection", async () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-replies-"));
  try {
    const catalog = { ids: ["first", "second"], metadata: {} };
    saveCatalog(root, p, catalog);
    saveToolCheck(root, p, "first", {
      status: "passed",
      checked: 42,
      elapsed: 1,
      toolCall: true,
      roundTrip: true,
    });
    expect(replyChecks(root, p)).toEqual({});
    saveReplyCheck(root, p, "first", "replied");
    expect(replyChecks(root, p).first?.status).toBe("replied");
    saveReplyCheck(root, p, "second", "replied");
    saveReplyCheck(root, p, "first", "failed");
    saveCatalog(root, p, catalog);
    const saved = replyChecks(root, p);
    expect(saved.first?.status).toBe("failed");
    expect(saved.first?.checked).toBeGreaterThan(0);
    expect(saved.second?.status).toBe("replied");
    expect((await Bun.file(replyCheckFile(root, p)).json()).checks).toEqual(
      saved,
    );
    expect(replyChecks(root, { ...p, picks: ["second"] })).toEqual(saved);
    for (const change of [
      { name: "another" },
      { credential: "replacement" },
      { base: "https://other.example.org" },
      { protocol: "responses" },
    ] as const)
      expect(replyChecks(root, { ...p, ...change })).toEqual({});
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("missing or invalid reply history leaves models unchecked", () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-invalid-replies-"));
  try {
    const path = replyCheckFile(root, p);
    write(path, "{");
    expect(replyChecks(root, p)).toEqual({});
    write(
      path,
      JSON.stringify({
        ...p,
        checks: {
          available: { status: "replied", checked: 20, message: "discard" },
          unsupported: { status: "passed", checked: 21 },
          missingTime: { status: "failed" },
          badTime: { status: "replied", checked: -1 },
        },
      }),
    );
    expect(replyChecks(root, p)).toEqual({
      available: { status: "replied", checked: 20 },
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
