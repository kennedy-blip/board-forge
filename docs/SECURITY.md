# Security

- App data is stored locally by default.
- No app-data network requests occur until optional sync is explicitly configured and enabled.
- Sync uses authenticated transport and client-side authenticated encryption.
- Passphrases and bearer tokens must never appear in logs, exported backups, or ciphertext envelopes.
- PGN and backup inputs are untrusted and must be validated before persistence.
- The Android offline variant should not request network permission. Sync is a separately labelled build variant.
- Relay deployments must use HTTPS behind a reverse proxy with HSTS.
