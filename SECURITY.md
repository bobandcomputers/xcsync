# Credential handling

Enter API keys only in the local wizard. The wizard sends the key to the displayed endpoint for discovery before you confirm saving it. OpenCode stores the key as a local account. Treat the OpenCode database as sensitive.

Manual sync uses the local OpenCode client's credential list API, which returns credentials for all saved accounts to the process. xcsync checks that the account is active and matches the saved account ID, integration and base URL before using a key. Automatic refresh resolves the active account through the OpenCode plugin API. The profile files and backups contain account identifiers and endpoint URLs. Avoid URLs containing secrets.

The local catalog stores model IDs and recognized metadata fields. Profiles and their backup store per-model overrides. Inspection reads resolved values and their sources from the local OpenCode plugin, including models outside your current selection. The plugin omits provider credentials, request bodies and headers from inspection results.

For model reply tests, xcsync checks the provider and base URL, then sends the model ID and a short greeting prompt to the local OpenCode service. OpenCode handles authentication and text generation. The test does not read the API key or create a chat session. xcsync saves the latest outcome and completion time per model in `xcsync/replies/`. It leaves out the reply text and error messages.

Reply tests and tool verification store the API base URL, OpenCode credential ID and request protocol so xcsync can detect when the saved connection changes. Neither stores the key. Tool verification uses a temporary workspace and agent, denies other permissioned actions, and removes its probe plugin and workspace after the run.

The Claude Desktop gateway listens on loopback only (`127.0.0.1`). Its configuration file stores the upstream provider key and the separate local gateway key with the same local file permissions as other xcsync state. The gateway accepts only the local Bearer key, forwards requests to the configured upstream protocol, and does not expose the upstream key to Claude Desktop. Treat the xcsync configuration directory as sensitive and exclude it from public backups and diagnostic reports.

Report security issues privately through GitHub's security reporting feature when available, or contact the maintainer privately. Omit API keys, authorization headers, credential exports and private endpoints from public issues. Revoke any key you accidentally publish.
