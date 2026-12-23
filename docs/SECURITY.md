# Security model

- Local-first storage; no app-data network calls until the user explicitly configures sync.
- No analytics or telemetry.
- Sync secrets are never logged or included in backups.
- Relay deployments must use HTTPS behind a reverse proxy with HSTS.
- Imported PGN and backup data are untrusted input and must be validated before persistence.
