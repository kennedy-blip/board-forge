# Scope and limitations

BOARD-FORGE contains no chess engine in the search/evaluation sense: no evaluation, best-move search, computer opponent, puzzle generation, tablebases, online play, clocks, or tournament timing.

Material counts are simple piece-value totals and are not an evaluation. Opening Cartulary data is computed only from the user's imported games. Position structural checks are heuristics, not proof of reachability. PGN support is limited to documented tags, SAN movetext, NAGs, brace comments, and nested variations. Line Drill checks against the saved line only. Role presets are local presentation settings, not security boundaries. Frame Preview grants no native permission. Android has no sign-in and no analytics.

Sync, when enabled, stores encrypted envelopes on a user-operated relay. The relay operator can still observe workspace identifiers, operation timing, and payload sizes.
