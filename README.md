# BOARD-FORGE

Offline-first chess study studio for legal move exploration, PGN/FEN workflows, annotated review, and personal study data.

## Current implementation status

This repository is being built in the phased order defined by the master build brief. The initial commit establishes the Vue/Vite application shell and strict JavaScript-only guard. Features are only marked complete after their implementation and verification exist in the repository and CI.

## Product scope

BOARD-FORGE is a rules and study tool, not a chess-playing engine. It does not provide evaluation, best-move search, a computer opponent, puzzle generation, tablebases, online play, clocks, or tournament timing. Material values are counts, not evaluations. Opening data is derived only from games imported by the user.

## Development

- Node.js 22
- `npm install`
- `npm run dev`
- `npm test`
- `npm run build`

The application is designed to keep user data local. Sync, when implemented, will be explicitly opt-in and use a self-hosted relay.

## Security and privacy

No analytics, telemetry, remote fonts, online opening database, or external chess-data service is included. The Android offline variant is intended to request no network permission.

See `docs/SCOPE.md` and `docs/SECURITY.md` for detailed limits and security notes.
