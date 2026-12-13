# Contributing

Use Bun 1.4.4. Run `bun install --frozen-lockfile`, `bun run check` and `bun test` before submitting changes. `bun run start` bundles the plugin and runs the wizard against your local OpenCode installation. Use a test profile and a mock provider when changing credential or sync behavior.

Keep endpoint discovery in `src/discovery.ts` and OpenCode integration in `src/opencode/`. The CLI bundles the plugin as text, so it can install it without a separate download.

## Releases

The installers target `bobandcomputers/xcsync`. Fork maintainers should update the repository URLs in the README and both installers. Set the version in `package.json`, commit the changes, then push a matching tag such as `v0.1.0`. The workflow builds `xcsync.js` once, checks types, runs tests and launches the same bundle through OpenCode on each target. Successful tag builds publish `xcsync.js` and `SHA256SUMS` to GitHub Releases.
