const result = await Bun.build({
  entrypoints: ["src/cli.ts"],
  target: "bun",
  minify: true,
  // Child processes must run OpenCode normally, including service startup.
  banner: "delete process.env.BUN_BE_BUN;",
  naming: "xcsync.js",
  outdir: "dist",
});
if (!result.success) throw new AggregateError(result.logs, "Build failed");
const [bundle] = result.outputs;
if (!bundle || bundle.size > 200_000)
  throw new Error("Expected a bundle under 200 KB");
const digest = Bun.SHA256.hash(await bundle.arrayBuffer(), "hex");
await Bun.write("dist/SHA256SUMS", `${digest}  xcsync.js\n`);
console.log(`dist/xcsync.js (${bundle.size} bytes)`);
