# xcsync

[English](README.en.md) | [فارسی](README.md)

xcsync keeps your model list and capabilities up to date in OpenCode. If a model disappears and later returns, xcsync remembers your selection and any settings you changed for that model.

You’ll need [OpenCode](https://opencode.ai/docs/) v2.4.3 or later and an API URL and key from an OpenAI-compatible provider. On Linux and Windows, xcsync works with either the standalone CLI or the Desktop app’s bundled CLI.

## Install

Open PowerShell on Windows or a terminal on Linux. Install OpenCode Desktop or the standalone CLI first, then copy the command for your system, paste it and press Enter.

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
2. Choose a previously used API base URL or enter a new one. Check the address, then paste your API key. xcsync remembers URLs for the next setup.
3. Choose the request format your provider supports, pick your models or filter them with ID patterns, and choose a refresh schedule.
4. **In OpenCode**, type `/models` and choose a model under your account name.

If your models are missing, wait a few seconds and type `/reload` in OpenCode.

## Choose what appears in `/models`

By default, OpenCode shows your selected xcsync models alongside its usual models. Run `xcsync` and choose **Hide OpenCode defaults (xcsync only)** to hide every other provider's models, including any you added outside xcsync. Choose **Show OpenCode default models** to bring back the previous list. Models you disabled elsewhere stay disabled.

You can also run `xcsync defaults hide` or `xcsync defaults show`. Run `xcsync defaults` to check the saved setting. It applies across projects and survives syncs and restarts. Wait a few seconds and reopen `/models`. If the list hasn't updated, run `/reload` in OpenCode.

This filter leaves accounts and provider settings in place. OpenCode may still accept hidden models by their full ID.

## List models and check their last reply

Run `xcsync models` or choose **List models by provider**. The table lists each cached model once, with the most widely shared models first. The last two columns show the number of providers and their names, separated by commas.

**Last active** shows the latest completed **Test model replies** result across the providers listed for that model: ✅ active, ❌ not active, ⚪ unchecked. When there is room, the emoji is followed by the local date and time of that test. The legend below the table explains the emoji. To see one provider's result, open **Manage providers**, select the provider and choose **List all models**. That view separates enabled and disabled models and still shows every provider offering each model.

Listing models reads the local cache and sends no test requests. Results start out unchecked because earlier versions didn't save reply tests. Each provider's history is tied to its OpenCode account, base URL and request format. Changing any of these starts a new history. xcsync saves the result and test time, without reply text or error messages. Sync and tool verification leave reply results alone. `xcsync models --json` includes `lastCheck` with the provider, status and time in Unix milliseconds, or `null` if unchecked.

## Inspect or change a model

Run `xcsync providers`, choose an account, then choose an action.

- **List all models** includes models that can't return text, such as image generators. These stay unchecked in the reply column.
- **Inspect model details** shows the model type, tool calling, input and output formats, temperature, reasoning efforts, structured output, token limits, family, release date and prices. Each value includes its source. `unknown` means xcsync has no value for that field.
- **Override model capabilities** lets you change one field for that model on that account. For example, if a model rejects tools, choose **Tool calling** and **No**. To undo the change, select that field again and choose **Automatic detection**. Other settings stay in place.

When choosing models, **Filter models by ID patterns** lets you include future models automatically. Enter comma-separated patterns such as `claude-*`, then add exclusions such as `*-preview`. A model must match an include pattern when one is present, and an exclude pattern always removes it. Patterns without `/` also match the model name after the provider prefix, so `claude-*` matches `anthropic/claude-sonnet`.

OpenCode picks up edits within a few seconds. Syncing, changing your model selection or replacing the API key preserves overrides. To upgrade to v0.7.0, rerun the installer. Starting `xcsync providers` or running `xcsync sync` updates the plugin. Existing profiles and ID-only caches still work.

<details>
<summary>Test model replies</summary>

Run `xcsync providers`, select a provider and choose **Test model replies**. The test includes only chat models that accept and return text. You can test enabled models, all eligible models or a selection by name. This leaves your saved selection alone and creates no OpenCode chats.

Once you confirm, OpenCode uses your account with that provider to ask each model to say hello. You’ll see the reply and response time, or an error if the model returns no text or takes longer than 60 seconds. Your provider may charge for each request. Press `Ctrl+C` to stop. A successful reply confirms text generation only.

</details>

<details>
<summary>Verify tool calling</summary>

Run `xcsync providers`, select a provider and choose **Verify tool calling**. xcsync runs one harmless probe tool call and one follow-up request for each selected text chat model through the resolved OpenCode CLI. A pass means OpenCode received the tool call, returned the fixed probe result, and received a final model response after that result. Provider charges may apply.

The check runs in a temporary workspace with a temporary agent that denies other permissioned actions and allows only the probe. It archives the verification session and removes the probe plugin when finished. Results are saved per provider and model with the API base URL, OpenCode account ID and request protocol used for the check. Replacing that connection marks the result as needing re-verification. Older saved results without connection details are also marked stale. Model inspection shows the check time, and stale results do not enable tool support.

</details>

<details>
<summary>Commands, updates and removal</summary>

| Command                    | What it does                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| `xcsync`                   | Opens the wizard                                                                          |
| `xcsync providers`         | Chooses models, inspects capabilities, tests replies and manages accounts                 |
| `xcsync models`            | Lists cached models, last reply test results, provider counts and provider names          |
| `xcsync sync`              | Reports added (`+`), missing (`-`) and metadata-only (`~`) changes                        |
| `xcsync defaults`          | Shows the picker setting. Add `hide` for xcsync only or `show` to include other providers |
| `xcsync status`            | Shows the picker setting, enabled counts, sync time, tool checks and errors               |
| `xcsync configure`         | Connects another provider                                                                 |
| `xcsync export <provider>` | Exports provider details and its API key as JSON                                          |
| `xcsync doctor`            | Diagnoses OpenCode executable, config, plugin, service and model state                    |
| `xcsync restore`           | Restores the previous selections, overrides and refresh intervals                         |
| `xcsync uninstall`         | Removes xcsync accounts, plugin, data and installed files                                 |

To update, run the install command again. Starting `xcsync providers` or running `xcsync sync` updates the OpenCode plugin. Uninstall asks for confirmation and leaves OpenCode and other providers installed.

Run `xcsync doctor` when OpenCode shows a missing or stale model. It reports which OpenCode executable xcsync selected, whether it came from Desktop or the standalone CLI, the active config directory, the installed plugin version, the running service version, and provider model registration. It gives the next command when a state is stale. Add `--json` to `doctor`, `models`, `status` or `sync` for machine-readable output. These commands return a nonzero exit code when they find a problem.

Run `xcsync export <provider>` to print a JSON bundle with that provider's API key, base URL, protocol, model selection, overrides, cached catalog, and tool checks. The command reads the saved key from OpenCode and includes it in the JSON output.

</details>

<details>
<summary>Compatibility, troubleshooting and technical details</summary>

Windows and Linux (glibc) support x64 and ARM64. xcsync can use the CLI bundled with the Windows installer and Linux Desktop packages, or the mounted Linux AppImage. Keep the AppImage running while using xcsync. A separate CLI installation is not needed with these Desktop installs. A standalone CLI installed directly or through npm also works. Remove any old `xcsync.exe` before installing on Windows.

While the OpenCode plugin is loaded, it refreshes every 5, 15, 30 or 60 minutes. You can exit xcsync after setup. Manual mode fetches the list during setup, after a key replacement, or when you run `xcsync sync`. Sync checks up to three providers at a time. Network errors and HTTP 408, 425, 429 and 5xx responses get up to three attempts; `Retry-After` is honored for waits of up to 10 seconds. Longer waits are left for the next scheduled sync. A failed sync returns a nonzero exit code and marks the last successful catalog as stale.

Discovery sends a bearer-authenticated `GET` to the base URL plus `/models`. It expects a complete list such as `{"data":[{"id":"org/model"}]}`. Sync and automatic refresh only fetch the list. **Test model replies** uses OpenCode’s stateless `experimental.generate.text` API with the provider’s configured request format. **Verify tool calling** runs the resolved OpenCode CLI with a temporary probe plugin, so it exercises the same provider adapter used by Desktop and the standalone CLI. The saved result is shown by inspection immediately; OpenCode may still need `/reload` before its live model metadata changes.

### How xcsync resolves capabilities

The plugin resolves each field separately. Your override takes priority, followed by explicit `/models` metadata, an exact OpenCode catalog match, a recognized alias and OpenCode defaults. For example, the context window can come from the provider while the tool setting comes from your override. OpenCode assumes tools are available for an unknown chat model. A default or catalog value is an assumption about your endpoint. OpenCode handles tool execution.

For aliases, xcsync recognizes specific vendor prefixes, free variants and Claude version spellings. For example, `openai/gpt-6.3-astra-free` can use `gpt-6.3-astra` as a template, and `anthropic/claude-opus-5.5` can match `claude-opus-5-5`. Requests always use the full ID from your provider. The plugin skips `xcsync-*` templates and leaves out other providers’ request headers and bodies.

The `inferred` label marks a classification or setting derived from the model name, output format or type. Image, video, embedding, audio and transcription models do not inherit chat tool support. A chat model that accepts images can still be a text model. Choosing a model type does not add an API to your provider. The plugin uses the Chat Completions or Responses adapter you selected.

OpenCode receives tool support, modalities, temperature, limits, family, release time and compatible reasoning variants. Inspection also shows reasoning and structured output when reported. Prices use USD per million tokens. The plugin converts per-token `pricing.prompt` and `pricing.completion` and registers costs only when it has both input and output prices. It does not borrow prices from another provider. `xcsync doctor` compares the saved catalog with the provider and model registrations exposed by the running OpenCode service.

If the endpoint times out, returns an error, or sends an empty or invalid list, xcsync keeps the last successful list. `xcsync status` labels that catalog as stale and shows the latest error. For HTTP 401 or 403, check account permissions or replace the key. For HTTP 404, check whether the URL needs `/v1`. Use HTTPS except for local development on loopback. Redirects and paginated inventories are unsupported.

### Storage and removal

OpenCode saves keys in its local credential database. `opencode debug paths config` shows the directory containing `plugins/xcsync/index.js` and `xcsync/` with preferences, a one-step backup and cached model IDs and metadata. The wizard leaves `opencode.json` and `opencode.jsonc` untouched. See [SECURITY.md](SECURITY.md) for credential handling.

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
