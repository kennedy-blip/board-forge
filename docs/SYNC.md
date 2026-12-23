# Optional encrypted sync

Sync is disabled by default. No app-data network requests are made until the user enables sync, saves a relay origin and workspace ID, enters a bearer token and passphrase for the session, and presses Sync now.

## Client cryptography

- A 16-byte random vault salt is created once and stored in the local IndexedDB vault.
- PBKDF2-SHA-256 derives a non-extractable AES-256-GCM key using 600,000 iterations.
- Each envelope uses a fresh 12-byte IV.
- Additional authenticated data is exactly `board-forge|v1|workspace=<workspaceId>|op=<operationId>|kdf=1`.
- The passphrase is used only for local key derivation. It is never sent to the relay.
- The bearer token is sent only as the HTTP Authorization header. Neither secret is stored in app settings or backups.

## Queue behavior

Mutations to library, moves, and positions enqueue an immutable record snapshot in the same IndexedDB transaction. Queue items remain until the relay acknowledges their operation IDs as stored or duplicate. Network failures and HTTP 429/503 responses retain entries and schedule bounded exponential retry with jitter and Retry-After support.

## Conflict behavior

Remote records with a greater revision replace local records. Equal revisions keep the local record. The sync panel reports conflicts; it does not silently overwrite local equal-revision content.

## Relay metadata

The relay stores ciphertext only, but its operator can observe workspace IDs, resource names, operation IDs, request timing, and payload sizes. See [RELAY.md](RELAY.md).
