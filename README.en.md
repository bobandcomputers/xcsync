# xcsync

[English](README.en.md) | [فارسی](README.md)

xcsync keeps your model list up to date in OpenCode. If your provider removes a model and later brings it back, xcsync remembers your choice.

You’ll need the [OpenCode CLI](https://opencode.ai/docs/) (v2.4.3 or later in v2) and an API URL and key from an OpenAI-compatible provider.

## Install

Open PowerShell on Windows or a terminal on Linux. Copy only the command for your system, paste it and press Enter.

**Linux**

```sh
curl -fsSL https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.sh | sh
```

**Windows**

```powershell
Invoke-Expression (Invoke-RestMethod https://raw.githubusercontent.com/bobandcomputers/xcsync/main/scripts/install.ps1)
```

## Connect your account

In the same window, run this command.

```sh
xcsync configure
```

1. Select **OpenCode** and give the account a short name like `work`.
2. Enter your provider’s API base URL. Check the address, then paste your API key.
3. Choose the request format your provider supports, pick your models and refresh schedule, then save.
4. **In OpenCode**, type `/models` and choose a model under your account name.

If your models are missing, wait a few seconds and type `/reload` in OpenCode.

<details>
<summary>Test model replies</summary>

Run `xcsync providers`, select a provider and choose **Test model replies**. Test enabled models, all listed models or just the ones you pick by name. This leaves your saved selection alone and creates no OpenCode chats.

Once you confirm, OpenCode uses your account with that provider to ask each model to say hello. You’ll see the reply and response time, or an error if the model returns no text or takes longer than 60 seconds. Your provider may charge for each request. Press `Ctrl+C` to stop.

</details>

<details>
<summary>Commands, updates and removal</summary>

| Command            | What it does                                                                   |
| ------------------ | ------------------------------------------------------------------------------ |
| `xcsync`           | Opens the wizard                                                               |
| `xcsync configure` | Connects another provider                                                      |
| `xcsync sync`      | Refreshes all accounts and prints added and missing IDs                        |
| `xcsync status`    | Shows enabled counts, last successful checks and errors                        |
| `xcsync providers` | Tests replies, changes models, intervals or keys, or removes an account        |
| `xcsync restore`   | Restores the previous selection and interval preferences for existing accounts |
| `xcsync uninstall` | Removes xcsync accounts, plugin, data and installed files                       |

To update, run the install command again, then run `xcsync sync`. Uninstall asks for confirmation and leaves OpenCode and other providers installed.

</details>

<details>
<summary>Compatibility, troubleshooting and technical details</summary>

Windows and Linux (glibc) support x64 and ARM64. OpenCode can be installed directly or through npm. Remove any old `xcsync.exe` before installing on Windows.

While the OpenCode plugin is loaded, it refreshes every 5, 15, 30 or 60 minutes. You can exit xcsync after setup. Manual mode fetches the list during setup, after a key replacement, or when you run `xcsync sync`. A failed sync returns a nonzero exit code.

Discovery sends a bearer-authenticated `GET` to the base URL plus `/models`. It expects a complete list such as `{"data":[{"id":"org/model"}]}`. Sync and automatic refresh only fetch the list. **Test model replies** uses OpenCode’s stateless `experimental.generate.text` API with the provider’s configured request format.

For an exact model-ID match, the plugin reuses variants and tool-call capability already known to OpenCode. Unmatched models use OpenCode's defaults, including the default assumption that tools are supported. The reply test checks text generation only.

If the endpoint times out, returns an error, or sends an empty or invalid list, xcsync keeps the last successful list. Check `xcsync status` for details. For HTTP 401 or 403, check account permissions or replace the key. For HTTP 404, check whether the URL needs `/v1`. Use HTTPS except for local development on loopback. Redirects and paginated inventories are unsupported.

### Storage and removal

OpenCode saves keys in its local credential database. `opencode debug paths config` shows the directory containing `plugins/xcsync/index.js` and `xcsync/` with preferences, a one-step backup and cached model IDs. The wizard leaves `opencode.json` and `opencode.jsonc` untouched. See [SECURITY.md](SECURITY.md) for credential handling.

`xcsync uninstall` removes xcsync’s saved keys, plugin, settings, backup, cache, installed files and Windows user Path entry. `xcsync uninstall --yes` skips confirmation.

</details>

<details>
<summary>Run and build from source</summary>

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

</details>

[MIT](LICENSE)
