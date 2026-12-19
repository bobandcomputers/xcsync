import { expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { stripVTControlCharacters } from "node:util";
import { type DoctorCheck, type DoctorReport } from "../src/doctor";

function render(checks: DoctorCheck[], color: boolean, columns = 80) {
  const report: DoctorReport = {
    version: "0.5.0",
    platform: { os: "linux", arch: "x64" },
    opencode: {
      candidates: [],
      selected: null,
      configDir: null,
      xcsyncRoot: null,
      plugin: null,
      service: {
        reachable: false,
        loadedVersion: null,
        loadedRoot: null,
        diagnostics: "not_checked",
        error: null,
      },
    },
    providers: [],
    checks,
    ok: checks.every(
      (check) => check.status === "pass" || check.status === "info",
    ),
  };
  const env: NodeJS.ProcessEnv = { ...process.env, TERM: "xterm-256color" };
  delete env.NO_COLOR;
  delete env.FORCE_COLOR;
  delete env.NODE_DISABLE_COLORS;
  if (color) env.FORCE_COLOR = "1";
  else env.NO_COLOR = "1";
  const result = spawnSync(
    process.execPath,
    [
      "--eval",
      `import { printDoctor } from "./src/doctor";
       process.stdout.columns = ${columns};
       const report = ${JSON.stringify(report)};
       const before = JSON.stringify(report);
       printDoctor(report);
       if (JSON.stringify(report) !== before) throw new Error("Renderer mutated report");`,
    ],
    { cwd: `${import.meta.dir}/..`, env, encoding: "utf8" },
  );
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(0);
  expect(result.stderr).toBe("");
  return result.stdout;
}

const passed: DoctorCheck = {
  id: "opencode-cli",
  status: "pass",
  detail: "OpenCode 2.4.3 is available.",
};
const warning: DoctorCheck = {
  id: "plugin",
  status: "warn",
  detail: "The installed xcsync plugin is an older build.",
  fix: "Run xcsync sync, then /reload in OpenCode.",
};
const failure: DoctorCheck = {
  id: "service",
  status: "fail",
  detail: "The OpenCode service is unavailable.",
  fix: "Restart OpenCode, then run xcsync doctor again.",
};

test("doctor highlights failures first without changing the report", () => {
  const output = render([passed, warning, failure], true);
  const plain = stripVTControlCharacters(output);
  expect(output).toContain("\x1b[31m");
  expect(output).toContain("\x1b[33m");
  expect(output).toContain("\x1b[32m");
  expect(output).toContain("\x1b[7m");
  expect(plain).toContain("NEEDS ATTENTION");
  expect(plain).toContain("1 failed  /  1 warning  /  1 passed");
  expect(plain.indexOf("Failures (1)")).toBeLessThan(
    plain.indexOf("Warnings (1)"),
  );
  expect(plain.indexOf("Warnings (1)")).toBeLessThan(
    plain.indexOf("Passed checks (1)"),
  );
  expect(plain).toContain(
    "OpenCode is running an older or unavailable xcsync service.",
  );
  expect(plain).toContain(`Fix: ${failure.fix}`);
  expect(plain).toContain(`Fix: ${warning.fix}`);
});

test("doctor keeps status and fixes readable with NO_COLOR", () => {
  const output = render([passed, warning, failure], false);
  expect(output).not.toContain("\x1b[");
  expect(output).toContain("NEEDS ATTENTION");
  expect(output).toContain("Failures (1)");
  expect(output).toContain("Warnings (1)");
  expect(output).toContain(failure.detail);
  expect(output).toContain(`Fix: ${failure.fix}`);
});

test("doctor uses a yellow summary for warnings without failures", () => {
  const output = render([passed, warning], true);
  expect(output).toContain("\x1b[33m");
  expect(output).not.toContain("\x1b[31m");
  const plain = stripVTControlCharacters(output);
  expect(plain).toContain("NEEDS ATTENTION");
  expect(plain).not.toContain("Failures (");
});

test("doctor renders a green ready state and neutral notes", () => {
  const output = render(
    [
      passed,
      {
        id: "providers",
        status: "info",
        detail: "No providers configured yet.",
      },
    ],
    true,
  );
  expect(output).toContain("\x1b[32m");
  const plain = stripVTControlCharacters(output);
  expect(plain).toContain("READY");
  expect(plain).toContain("OpenCode and xcsync are ready.");
  expect(plain).toContain("Notes (1)");
  expect(plain).toContain("No providers configured yet.");
  expect(plain).not.toContain("NEEDS ATTENTION");
});

test("doctor summary wraps to a 40-column terminal with and without color", () => {
  for (const color of [false, true]) {
    const output = stripVTControlCharacters(
      render([warning, failure], color, 40),
    );
    const summary = output.split("\n\n  Platform")[0]!;
    for (const line of summary.split("\n")) {
      expect(Bun.stringWidth(line)).toBeLessThanOrEqual(40);
    }
    expect(summary.replace(/\s+/g, " ")).toContain("NEEDS ATTENTION");
  }
});
