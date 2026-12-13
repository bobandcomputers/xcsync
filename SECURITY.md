# Credential handling

Enter API keys only in the local wizard. The wizard sends the key to the displayed endpoint for discovery before you confirm saving it. OpenCode stores the key as a local account. Treat the OpenCode database as sensitive.

Manual sync uses the local OpenCode client's credential list API, which returns credentials for all saved accounts to the process. xcsync matches the selected account ID, integration and base URL before using a key. Automatic refresh resolves the active account through the OpenCode plugin API. The profile files and backups contain account identifiers and endpoint URLs. Avoid URLs containing secrets.

Report security issues privately through GitHub's security reporting feature when available, or contact the maintainer privately. Omit API keys, authorization headers, credential exports and private endpoints from public issues. Revoke any key you accidentally publish.
