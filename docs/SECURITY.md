# Security and privacy

BOARD-FORGE is offline-first. It does not send games, positions, diagnostics, or usage analytics to a vendor service. The only network path for app data is optional sync to a relay explicitly configured by the user.

## Local storage

- One IndexedDB database, board-forge, with five stores: library, moves, positions, revisions, and vaultState.
- The default Android build omits the INTERNET permission.
- No analytics, telemetry, remote fonts, CDN scripts, online opening databases, tablebase requests, or time-server requests.
- Backups exclude sync queue entries and any token/passphrase fields. Sync credentials are never stored by the UI.

## Optional sync

Sync is disabled by default and runs only after the user presses Sync now. The client derives a non-extractable AES-256-GCM key using PBKDF2-SHA-256 with 600,000 iterations and a random 16-byte vault salt. Each envelope has a fresh 12-byte IV and authenticated workspace/operation context. The passphrase is never sent to the relay. The bearer token is sent only in the Authorization header.

The relay stores ciphertext, but its operator can observe workspace IDs, resource names, operation IDs, timing, and payload sizes. Use a relay you control and terminate TLS at a trusted reverse proxy.

## Android permissions

The offline variant uses the Android Storage Access Framework for document selection and export. It does not request broad storage, camera, microphone, or package-install permissions. The separately built sync variant adds INTERNET.

## Reporting

Do not include private game collections, sync tokens, or passphrases in public bug reports. Report security concerns privately to the repository owner.
