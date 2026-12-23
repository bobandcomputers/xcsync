# Releasing xcsync

The release contains one minified JavaScript bundle, `xcsync.js`. The bundle runs through the Bun runtime embedded in OpenCode v2.4.3 or later, either from the standalone CLI or from the CLI bundled with OpenCode Desktop. The build reports the bundle size without enforcing a fixed byte limit; keeping the artifact small remains useful for installation and startup performance.

## Testing and publishing

CI builds the bundle once, then tests the same artifact on Linux x64, Linux ARM64, Windows x64, and Windows ARM64. After `bun run build`, run `bun scripts/verify.ts linux-x64` with the target matching your machine. The integration test installs into a temporary home and exercises updates, discovery, registration, metadata changes, overrides, text replies, outage recovery and removal against a mock provider. Linux jobs also drive the interactive provider menu. On a matching `v*` tag, the publish job uploads the bundle and `SHA256SUMS` to one [GitHub Release](https://cli.github.com/manual/gh_release_create).
