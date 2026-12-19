import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Problem } from "../discovery";

type Environment = Record<string, string | undefined>;

export type OpenCodeCommandSource = "override" | "standalone" | "desktop";

export type OpenCodeCommandCandidate = {
  command: string[];
  executable: string;
  source: OpenCodeCommandSource;
};

export type OpenCodeCommandInspection = OpenCodeCommandCandidate & {
  version?: string;
  supported: boolean;
  error?: string;
};

export function openCodeEnvironment(): Record<string, string> {
  const env = Object.fromEntries(
    Object.entries(process.env).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );
  delete env.BUN_BE_BUN;
  return env;
}

function desktopConfigNames(base: string) {
  try {
    return readdirSync(base, { withFileTypes: true })
      .filter(
        (entry) =>
          entry.isDirectory() && entry.name.startsWith("ai.opencode.desktop"),
      )
      .map((entry) => entry.name);
  } catch {
    return [];
  }
}

function stagedDesktopCliCandidates(
  platform: string,
  env: Environment,
  arch: string,
) {
  const home = env.USERPROFILE || env.HOME || "";
  const appData =
    platform === "win32"
      ? env.APPDATA || join(home, "AppData", "Roaming")
      : (env.XDG_CONFIG_HOME ?? join(home, ".config"));
  const cliArch = arch === "arm64" ? "arm64" : "x64";
  const roots = new Set(
    [appData, env.XDG_CONFIG_HOME, home && join(home, ".config")].filter(
      (value): value is string => !!value,
    ),
  );
  return [...roots].flatMap((base) =>
    desktopConfigNames(base).flatMap((name) => {
      const root = join(base, name, "cli");
      let versions: string[];
      try {
        versions = readdirSync(root, { withFileTypes: true })
          .filter(
            (entry) =>
              entry.isDirectory() &&
              entry.name.endsWith(`-${cliArch}`) &&
              /^\d+\.\d+\.\d+-/.test(entry.name),
          )
          .map((entry) => entry.name)
          .sort((left, right) => {
            const a = left.match(/^(\d+)\.(\d+)\.(\d+)-/)!;
            const b = right.match(/^(\d+)\.(\d+)\.(\d+)-/)!;
            for (let i = 1; i <= 3; i++) {
              const difference = Number(b[i]) - Number(a[i]);
              if (difference) return difference;
            }
            return 0;
          });
      } catch {
        return [];
      }
      const binary = platform === "win32" ? "opencode-cli.exe" : "opencode-cli";
      return versions.map((version) => join(root, version, binary));
    }),
  );
}

function mountedDesktopCliCandidates(env: Environment) {
  const roots = new Set<string>();
  if (env.APPDIR) roots.add(env.APPDIR);
  const directories = new Set(
    [env.TMPDIR, env.XDG_RUNTIME_DIR, tmpdir()].filter(
      (value): value is string => !!value,
    ),
  );
  for (const directory of directories) {
    try {
      for (const entry of readdirSync(directory, { withFileTypes: true }))
        if (entry.isDirectory() && entry.name.startsWith(".mount_"))
          roots.add(join(directory, entry.name));
    } catch {
      // AppImage mount directories can disappear while Desktop exits.
    }
  }
  const relativePaths = [
    ["resources", "opencode-cli"],
    ["usr", "lib", "opencode", "resources", "opencode-cli"],
    ["usr", "lib", "opencode-desktop", "resources", "opencode-cli"],
    ["opt", "OpenCode", "resources", "opencode-cli"],
    ["usr", "share", "opencode", "resources", "opencode-cli"],
  ];
  return [...roots].flatMap((root) =>
    relativePaths.map((relativePath) => join(root, ...relativePath)),
  );
}

export function desktopCliCandidates(
  platform = process.platform,
  env: Environment = process.env,
  arch = process.arch,
) {
  if (platform === "win32") {
    const home = env.USERPROFILE || env.HOME || "";
    const local = env.LOCALAPPDATA || join(home, "AppData", "Local");
    const roots = [
      join(local, "Programs"),
      env.ProgramFiles,
      env["ProgramFiles(x86)"],
    ].filter((value): value is string => Boolean(value));
    const names = ["OpenCode", "OpenCode Beta", "OpenCode Dev"];
    return [
      ...stagedDesktopCliCandidates(platform, env, arch),
      ...roots.flatMap((root) =>
        names.map((name) => join(root, name, "resources", "opencode-cli.exe")),
      ),
    ];
  }

  if (platform === "linux")
    return [
      ...stagedDesktopCliCandidates(platform, env, arch),
      ...mountedDesktopCliCandidates(env),
      "/opt/OpenCode/resources/opencode-cli",
      "/opt/OpenCode Beta/resources/opencode-cli",
      "/opt/OpenCode Dev/resources/opencode-cli",
      "/usr/lib/opencode/resources/opencode-cli",
      "/usr/lib/opencode-desktop/resources/opencode-cli",
    ];

  return [];
}

export function resolveOpenCodeCandidates(
  platform = process.platform,
  env: Environment = process.env,
  which: (name: string) => string | null = Bun.which,
  fileExists: (path: string) => boolean = existsSync,
  arch = process.arch,
): OpenCodeCommandCandidate[] {
  const candidates: OpenCodeCommandCandidate[] = [];
  if (env.XCSYNC_OPENCODE_CLI) {
    const selected = env.XCSYNC_OPENCODE_CLI;
    const command =
      platform === "win32" && /\.(?:cmd|bat)$/i.test(selected)
        ? ["cmd.exe", "/d", "/c", selected]
        : [selected];
    return [{ command, executable: selected, source: "override" }];
  } else if (platform === "win32") {
    const executable = which("opencode.exe") ?? which("opencode");
    if (executable)
      candidates.push({
        command: /\.(?:cmd|bat)$/i.test(executable)
          ? ["cmd.exe", "/d", "/c", executable]
          : [executable],
        executable,
        source: "standalone",
      });
  } else {
    const executable = which("opencode");
    if (executable)
      candidates.push({
        command: [executable],
        executable,
        source: "standalone",
      });
  }

  for (const desktop of desktopCliCandidates(platform, env, arch))
    if (fileExists(desktop))
      candidates.push({
        command: [desktop],
        executable: desktop,
        source: "desktop",
      });
  return candidates;
}

export function resolveOpenCodeCommand(
  platform = process.platform,
  env: Environment = process.env,
  which: (name: string) => string | null = Bun.which,
  fileExists: (path: string) => boolean = existsSync,
  arch = process.arch,
) {
  return resolveOpenCodeCandidates(platform, env, which, fileExists, arch).map(
    (candidate) => candidate.command,
  );
}

export function parseOpenCodeVersion(output: string) {
  const match = output.match(/(?:^|\s)v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  return {
    version: `${major}.${minor}.${patch}`,
    supported: major === 2 && (minor > 4 || (minor === 4 && patch >= 3)),
  };
}

function processError(
  stdout: Uint8Array,
  stderr: Uint8Array,
  exitCode: number,
) {
  const output = (stderr.toString() || stdout.toString()).trim();
  const detail = output.replace(/\s+/g, " ").slice(0, 240);
  return detail || `exited with code ${exitCode}`;
}

export function inspectOpenCodeCandidates(
  env = openCodeEnvironment(),
  platform = process.platform,
  arch = process.arch,
): OpenCodeCommandInspection[] {
  return resolveOpenCodeCandidates(
    platform,
    env,
    Bun.which,
    existsSync,
    arch,
  ).map((candidate): OpenCodeCommandInspection => {
    try {
      const result = Bun.spawnSync([...candidate.command, "--version"], {
        env,
        stdout: "pipe",
        stderr: "pipe",
      });
      const parsed = parseOpenCodeVersion(
        result.stdout.toString() + "\n" + result.stderr.toString(),
      );
      if (!parsed)
        return {
          ...candidate,
          source: candidate.source,
          supported: false,
          error: processError(result.stdout, result.stderr, result.exitCode),
        };
      return {
        ...candidate,
        source: candidate.source,
        ...parsed,
        ...(result.exitCode
          ? {
              supported: false,
              error: processError(
                result.stdout,
                result.stderr,
                result.exitCode,
              ),
            }
          : {}),
      };
    } catch (error) {
      return {
        ...candidate,
        source: candidate.source,
        supported: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  });
}

export function openCodeConfigDirectory(
  command: string[],
  env = openCodeEnvironment(),
) {
  const result = Bun.spawnSync([...command, "debug", "paths", "config"], {
    env,
    stdout: "pipe",
    stderr: "pipe",
  });
  const directory = result.stdout.toString().trim();
  if (result.exitCode === 0 && isAbsolutePath(directory)) return { directory };
  return {
    error: processError(result.stdout, result.stderr, result.exitCode),
  };
}

function isAbsolutePath(value: string) {
  return (
    value.startsWith("/") ||
    value.startsWith("\\\\") ||
    /^[A-Za-z]:[\\/]/.test(value)
  );
}

export function openCodeCommand(env = openCodeEnvironment()) {
  const selected = inspectOpenCodeCandidates(env).find(
    (candidate) => candidate.supported,
  );
  if (selected) return selected.command;
  throw new Problem(
    "Install OpenCode Desktop or the v2.4.3+ CLI first. See https://opencode.ai/docs/",
  );
}
