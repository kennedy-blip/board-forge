# BOARD-FORGE

BOARD-FORGE is an offline-first chess study studio. It verifies legal moves and helps users review their own games and positions. It is not a chess-playing engine.

## Scope limits

- No evaluation, best-move search, computer opponent, puzzle generation, tablebases, online play, chess clock, or tournament timing.
- Material values are a piece-count ledger, not an evaluation.
- Opening data is computed only from games imported by the user.
- Position Compass checks are structural heuristics, not proof that a position is reachable.
- PGN support is limited to the documented subset.
- Local presentation roles are not authentication or security boundaries.
- Optional sync sends encrypted records to a relay chosen and operated by the user.

## Development

Requires Node.js 22. Run \`npm ci\`, \`npm test\`, \`npm run build\`, and \`npm run parity\`.

The web app is a Vite static build in \`dist/\`. Android uses Capacitor and Java 17. The relay is an independent Go 1.22 service. User data remains local unless the user explicitly configures sync.

## Privacy

No analytics, telemetry, remote fonts, online opening database, tablebase lookup, or external chess-data request is included. See [Security](docs/SECURITY.md), [Scope](docs/SCOPE.md), and [Rules](docs/RULES.md).
