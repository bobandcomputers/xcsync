# CLI audit 006 follow-up

Findings 1, 2, and 3 approved and addressed in `src/cli.ts`, `src/model-list.ts`, and `tests/model-list.test.ts`.

## Direction and purpose

Design read: a terminal model index for OpenCode users, using xcsync's established Clack CLI language and the summary-box treatment from audit 005. ENERGY 2 / RHYTHM 2 / MOTION 1.

- The summary box puts the real model total, configured provider total, and shared-model count before the catalog.
- Models are grouped by provider count, with the most widely shared models first, so overlap is easy to scan.
- Model IDs are bold and provider counts remain visible on every row. Provider names sit directly below each model, keeping their relationship clear when scanning.
- Cyan marks the summary border and group headings as one restrained accent. Yellow marks real stale-catalog issues. The words and group counts retain meaning without color.
- The list is a completed snapshot, so it stays still. Animation would delay scanning and add no information.

## Verification evidence

- `bun run check` passed.
- `bun test` passed: 34 tests, 228 expectations.
- `bun run build` passed: 174,406 bytes, below the 200,000-byte limit.
- Prettier check and `git diff --check` passed.
- A built-command smoke check used three cached providers, including a stale catalog. The output showed the summary, descending provider-count groups, each model's provider count and names, and the catalog issue. Forced-color output contained terminal color codes. `NO_COLOR` output had none, and both wrote no stderr. The stale catalog correctly returned exit code 1.
- A pseudo-terminal smoke check selected **List models by provider** from the interactive menu and confirmed it opened the formatted listing.
- This is noninteractive CLI output. It has no controls to click through. No fixed text/background color pair is shipped, so contrast across arbitrary terminal themes is not certified; labels and counts preserve meaning without color.
