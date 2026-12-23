# Scope and limits

BOARD-FORGE verifies chess legality and records study. It is not a chess engine: no evaluation, best-move search, computer opponent, puzzle generation, tablebases, online play, clocks, or tournament timing.

Material counts are piece-value totals, not evaluation. Opening Cartulary data is computed only from the user's imported games. Position structural checks are heuristics, not proof of reachability. PGN support is limited to the subset documented in the project specification. Role presets are local presentation preferences, not authentication or security boundaries. Frame Preview grants no native permission.

Sync, when enabled, sends encrypted record envelopes to a user-operated relay. The relay operator can still observe workspace identifiers, timing, and payload sizes.
