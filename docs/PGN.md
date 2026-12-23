# PGN support

The parser accepts multiple games with tag pairs, escaped quotes and backslashes, SAN movetext, move numbers, results, NAGs $0–$255, brace comments, and nested variations up to depth 16.

Each malformed token is surfaced in PGN Lint with a game index, ply or byte offset, original text, and a stable error code. Valid games can be imported after review; malformed games are not silently discarded.

Canonical export writes the Seven Tag Roster in order, then remaining tags alphabetically, then movetext with move numbers, SAN, NAGs, comments, variations, and the result token.

## Limits

- File size: 10 MiB.
- Games per import: 5,000.
- Plies per game: 2,000.
- Variation nesting depth: 16.
- Tag names: 1–64 characters.
- Tag values: at most 500 characters.
- Comments: at most 5,000 characters.

This is the documented BOARD-FORGE PGN subset, not a validator for every application-specific PGN extension.
