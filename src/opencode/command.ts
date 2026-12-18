import { existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Problem } from "../discovery";

type Environment = Record<string, string | undefined>;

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

export function resolveOpenCodeCommand(
  platform = process.platform,
  env: Environment = process.env,
  which: (name: string) => string | null = Bun.which,
  fileExists: (path: string) => boolean = existsSync,
) {
  const commands: string[][] = [];
  if (env.XCSYNC_OPENCODE_CLI) {
    const selected = env.XCSYNC_OPENCODE_CLI;
    return [
      platform === "win32" && /\.(?:cmd|bat)$/i.test(selected)
        ? ["cmd.exe", "/d", "/c", selected]
        : [selected],
    ];
  } else if (platform === "win32") {
    const executable = which("opencode.exe") ?? which("opencode");
    if (executable)
      commands.push(
        /\.(?:cmd|bat)$/i.test(executable)
          ? ["cmd.exe", "/d", "/c", executable]
          : [executable],
      );
  } else {
    const executable = which("opencode");
    if (executable) commands.push([executable]);
  }

  for (const desktop of desktopCliCandidates(platform, env))
    if (fileExists(desktop)) commands.push([desktop]);
  return commands;
}

function isSupportedVersion(output: string) {
  const match = output.match(/(?:^|\s)v?(\d+)\.(\d+)\.(\d+)/);
  if (!match) return false;
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  return major === 2 && (minor > 4 || (minor === 4 && patch >= 3));
}

export function openCodeCommand(env = openCodeEnvironment()) {
  for (const command of resolveOpenCodeCommand(process.platform, env)) {
    try {
      const result = Bun.spawnSync([...command, "--version"], {
        env,
        stdout: "pipe",
        stderr: "pipe",
      });
      if (result.exitCode === 0 && isSupportedVersion(result.stdout.toString()))
        return command;
    } catch {
      // A stale PATH entry should not prevent using an installed Desktop CLI.
    }
  }
  throw new Problem(
    "Install OpenCode Desktop or the v2.4.3+ CLI first. See https://opencode.ai/docs/",
  );
}
