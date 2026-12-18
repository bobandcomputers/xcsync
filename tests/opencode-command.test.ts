import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  desktopCliCandidates,
  openCodeEnvironment,
  resolveOpenCodeCommand,
} from "../src/opencode/command";

test("finds the newest staged Desktop CLI for the current architecture", () => {
  const home = mkdtempSync(join(import.meta.dir, "opencode-command-"));
  try {
    const cliRoot = join(home, ".config", "ai.opencode.desktop", "cli");
    mkdirSync(join(cliRoot, "2.4.3-x64"), { recursive: true });
    mkdirSync(join(cliRoot, "2.4.6-x64"), { recursive: true });
    mkdirSync(join(cliRoot, "2.4.6-arm64"), { recursive: true });

    expect(desktopCliCandidates("linux", { HOME: home }, "x64")[0]).toBe(
      join(cliRoot, "2.4.6-x64", "opencode-cli"),
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("finds staged Windows Desktop CLIs for the native architecture", () => {
  const home = mkdtempSync(join(import.meta.dir, "opencode-command-win-"));
  try {
    const cliRoot = join(
      home,
      "AppData",
      "Roaming",
      "ai.opencode.desktop",
      "cli",
    );
    mkdirSync(join(cliRoot, "2.4.6-arm64"), { recursive: true });

    expect(
      desktopCliCandidates(
        "win32",
        {
          USERPROFILE: home,
          APPDATA: join(home, "AppData", "Roaming"),
        },
        "arm64",
      )[0],
    ).toBe(join(cliRoot, "2.4.6-arm64", "opencode-cli.exe"));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("finds the OpenCode CLI inside an AppImage mount", () => {
  const mount = mkdtempSync(join(import.meta.dir, "opencode-appimage-"));
  try {
    expect(desktopCliCandidates("linux", { APPDIR: mount })).toContain(
      join(mount, "resources", "opencode-cli"),
    );
  } finally {
    rmSync(mount, { recursive: true, force: true });
  }
});

test("honors an explicitly selected Desktop CLI", () => {
  expect(
    resolveOpenCodeCommand(
      "linux",
      { XCSYNC_OPENCODE_CLI: "/opt/OpenCode/resources/opencode-cli" },
      () => null,
      () => false,
    ),
  ).toEqual([["/opt/OpenCode/resources/opencode-cli"]]);
});

test("does not pass Bun bundle mode to the OpenCode CLI", () => {
  process.env.BUN_BE_BUN = "1";
  try {
    expect(openCodeEnvironment().BUN_BE_BUN).toBeUndefined();
  } finally {
    delete process.env.BUN_BE_BUN;
  }
});
