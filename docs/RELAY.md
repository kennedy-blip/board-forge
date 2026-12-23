# Self-hosted relay

The relay is an independent Go 1.22 service. It stores opaque encrypted payload strings; it does not decrypt records or receive the client passphrase.

## Configuration

- `BOARD_FORGE_RELAY_TOKEN`: required bearer token, at least 32 characters.
- `BOARD_FORGE_ALLOWED_ORIGINS`: comma-separated exact origins. Wildcards are rejected.
- `BOARD_FORGE_DB`: SQLite database path; defaults to `board-forge-relay.db`.
- `ADDR`: listen address; defaults to `:8080`.

Terminate TLS at a reverse proxy. The proxy must send `Strict-Transport-Security` and forward only the required relay routes.

## Endpoints

- `GET /health` returns service health.
- `POST /v1/{resource}/{workspaceId}/operations` stores a batch of encrypted envelopes.
- `GET /v1/{resource}/{workspaceId}/operations?after=<cursor>&limit=<n>` lists operations after a per-resource, per-workspace cursor.

Only `library`, `moves`, and `positions` resources are accepted. Batches are limited to 500 operations, payloads to 256 KiB, and request bodies to 8 MiB. List limits default to 100 and cannot exceed 500.

Operation IDs are idempotent. Reusing an ID with the same payload is acknowledged as `duplicate`; reusing it with different content is rejected. Cursor sequences begin at 1 for each resource/workspace pair.

## Security

Bearer tokens are compared using constant-time comparison of SHA-256 digests. CORS uses an exact allowlist and never emits `*`. SQLite statements are parameterized, writes use `BEGIN IMMEDIATE`, and WAL mode is enabled. The relay stores encrypted payloads but still exposes workspace IDs, timing, and payload sizes to its operator.
