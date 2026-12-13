# xcsync

[English](README.en.md) | [فارسی](README.md)

Keep OpenCode's `/models` picker in sync with an OpenAI-compatible API. When your provider rotates its catalog, xcsync hides missing models and brings your selections back when they return.

Requires the [OpenCode](https://opencode.ai/docs/) v2.4.3 or newer v2 CLI on `PATH`. The native installer and the official npm package are supported; the npm package installs the native OpenCode binary for your platform. xcsync uses OpenCode's embedded Bun runtime through `BUN_BE_BUN=1`, so you don't need a separate Bun installation.

## Install

The installers download `xcsync.js` from [GitHub Releases](https://github.com/bobandcomputers/xcsync/releases/latest), verify it against `SHA256SUMS`, and add the `xcsync` command.

**Linux x64 or ARM64** with glibc

```sh
curl -fsSL https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.sh | sh
```

**Windows x64 or ARM64** in PowerShell

```powershell
Invoke-Expression (Invoke-RestMethod https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.ps1)
```

If you previously installed `xcsync.exe` on Windows, remove it before running the installer.

## Connect an account

1. Run `xcsync`. Choose **Set up a provider** and **OpenCode**.
2. Give the account a short ID such as `work`. Enter your provider's base URL, including the API version if needed, for example `https://api.example.com/v1`. Check the displayed address before entering your key in the masked prompt.
3. Choose **Chat Completions** or **Responses API** according to your provider's documentation.
4. Follow the entire catalog or search for individual models. Use the arrow keys to move, Tab to toggle a model and Enter to confirm.
5. Choose a refresh interval or manual updates. Confirm to save the account in OpenCode.
6. Open `/models` in OpenCode and choose a model under `work`. The full model reference starts with `xcsync-work/`. Allow a few seconds for changes to appear. Use `/reload` if needed.

Repeat setup with a different ID to connect another account. Each account has its own model selection and key. xcsync leaves other providers and your session's model choice alone.

## Commands

| Command            | What it does                                                                   |
| ------------------ | ------------------------------------------------------------------------------ |
| `xcsync`           | Opens the wizard                                                               |
| `xcsync configure` | Connects another provider                                                      |
| `xcsync sync`      | Refreshes all accounts and prints added and missing IDs                        |
| `xcsync status`    | Shows enabled counts, last successful checks and errors                        |
| `xcsync providers` | Changes selections, intervals or keys, or removes an account                   |
| `xcsync restore`   | Restores the previous selection and interval preferences for existing accounts |
| `xcsync uninstall` | Removes xcsync accounts, plugin, data and installed files                       |

## How refresh works

While the OpenCode plugin is loaded, it refreshes every 5, 15, 30 or 60 minutes. You can exit xcsync after setup. Manual mode fetches the list during setup, after a key replacement, or when you run `xcsync sync`. A failed sync returns a nonzero exit code.

Discovery sends a bearer-authenticated `GET` to the base URL plus `/models`. It expects a complete list such as `{"data":[{"id":"org/model"}]}`. Discovery makes no inference calls. For an exact model-ID match, the plugin reuses variants and tool-call capability already known to OpenCode. Unmatched models use OpenCode's defaults, including the default assumption that tools are supported. xcsync does not test whether a model or endpoint actually supports chat or tool calls.

If the endpoint times out, returns an error, or sends an empty or invalid list, xcsync keeps the last successful list. Check `xcsync status` for details. For HTTP 401 or 403, check account permissions or replace the key. For HTTP 404, check whether the URL needs `/v1`. Use HTTPS except for local development on loopback. Redirects and paginated inventories are unsupported.

## Storage, updates and removal

OpenCode saves keys in its local credential database. `opencode debug paths config` shows the directory containing `plugins/xcsync/index.js` and `xcsync/` with preferences, a one-step backup and cached model IDs. The wizard leaves `opencode.json` and `opencode.jsonc` untouched. See [SECURITY.md](SECURITY.md) for credential handling.

To update, rerun the installer and run `xcsync sync` to update the plugin. Run `xcsync uninstall` to remove all xcsync API keys from OpenCode, the xcsync plugin, saved settings, backup and model cache, plus the launcher, bundle and checksum files. It removes the install directory from the Windows user Path. The command asks for confirmation; `xcsync uninstall --yes` skips the prompt for deliberate scripted use. OpenCode and its other providers are left installed.

## Install and run from source

To run xcsync from a local checkout, install [Bun](https://bun.com) 1.4.4 and Git, then run:

```sh
git clone https://github.com/bobandcomputers/xcsync.git
cd xcsync
bun install --frozen-lockfile
bun run start
```

To check the source and build the release bundle, run these commands from the repository root:

```sh
bun run check
bun test
bun run build
```

Run the built bundle with `bun dist/xcsync.js`. See [CONTRIBUTING.md](CONTRIBUTING.md) for release instructions.

## License

[MIT](LICENSE)
