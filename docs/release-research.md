# Releasing xcsync

The release contains one minified JavaScript bundle, `xcsync.js` (about 100 KB). It runs on supported platforms through the Bun runtime embedded in native OpenCode 2.4.3 or later, so the app does not ship a separate runtime or four large executables.

## Testing and publishing

CI builds the bundle once, then tests the same artifact on Linux x64, Linux ARM64, Windows x64, and Windows ARM64. The integration test exercises the installer, updates, model discovery, and failure handling. On a matching `v*` tag, the publish job uploads the bundle and `SHA256SUMS` to one [GitHub Release](https://cli.github.com/manual/gh_release_create).
