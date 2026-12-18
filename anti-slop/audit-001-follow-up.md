# UI audit 001 follow-up

Finding 1 approved and addressed in `src/cli.ts`.

- Added a Clack styled title mark with Clack's terminal-aware Unicode fallback.
- Updated the interactive menu language to use a light anime inspired “next move” and “roster” voice.
- Kept the existing prompts, input behavior, and default terminal color system.

The CLI check and cross-platform build completed successfully with `bun run check && bun run build`.
