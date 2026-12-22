import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  openCodeDefaultsVisible,
  setOpenCodeDefaultsVisible,
  write,
} from "../src/state";

test("OpenCode default model visibility is on by default and persists changes", () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-settings-"));
  try {
    expect(openCodeDefaultsVisible(root)).toBe(true);
    setOpenCodeDefaultsVisible(root, false);
    expect(openCodeDefaultsVisible(root)).toBe(false);
    setOpenCodeDefaultsVisible(root, true);
    expect(openCodeDefaultsVisible(root)).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("only an explicit false can hide models, even if the settings file is damaged", () => {
  const root = mkdtempSync(join(tmpdir(), "xcsync-settings-invalid-"));
  try {
    const path = join(root, "settings.json");
    for (const value of [
      "{",
      "null",
      "{}",
      '{"showOpenCodeDefaults":"false"}',
    ]) {
      write(path, value);
      expect(openCodeDefaultsVisible(root)).toBe(true);
    }
    write(path, '{"unrelated":42}');
    setOpenCodeDefaultsVisible(root, false);
    expect(JSON.parse(readFileSync(path, "utf8"))).toEqual({
      unrelated: 42,
      showOpenCodeDefaults: false,
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
