# Chess rules implemented

The rules engine uses 0–63 square indexing from a1 through h8. It validates FEN structure, generates legal moves by filtering pseudo-legal moves that leave the moving side's king attacked, and handles pawn pushes and captures, en passant, all four promotions, sliding pieces, knights, kings, and castling. SAN generation and parsing are part of the study notation layer.

The move generator is validated with published perft reference positions. Perft is a move-generation correctness check, not an engine-strength test. This application does not search for a best move.
