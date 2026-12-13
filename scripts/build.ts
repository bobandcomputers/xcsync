import { mkdirSync } from "node:fs";
const targets = {
  "linux-x64": "bun-linux-x64-baseline",
  "linux-arm64": "bun-linux-arm64",
  "windows-x64": "bun-windows-x64-baseline",
};
mkdirSync("dist", { recursive: true });
for (const [name, target] of Object.entries(targets)) {
  if (process.argv[2] && process.argv[2] !== name) continue;
  const path =
    "dist/xcsync-" + name + (name.startsWith("windows") ? ".exe" : "");
  const proc = Bun.spawnSync(
    [
      "bun",
      "build",
      "src/cli.ts",
      "--compile",
      "--minify",
      "--no-compile-autoload-dotenv",
      "--no-compile-autoload-bunfig",
      "--target=" + target,
      "--outfile=" + path,
    ],
    { stdout: "inherit", stderr: "inherit" },
  );
  if (proc.exitCode) process.exit(proc.exitCode);
}
