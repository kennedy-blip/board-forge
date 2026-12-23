export const ENGINE_ERRORS=Object.freeze({
 SQUARE_INVALID:'Square is outside a1–h8.',
 FEN_FIELD_COUNT:'FEN must contain six fields.',
 FEN_RANK_COUNT:'FEN must contain eight ranks.',
 FEN_RANK_INVALID:'FEN piece placement is malformed.',
 FEN_KINGS:'FEN must contain exactly one king per side.',
 FEN_SIDE:'FEN side-to-move field must be w or b.',
 FEN_CASTLING:'FEN castling rights are malformed.',
 FEN_EP:'FEN en-passant target is invalid for the side to move.',
 FEN_COUNTERS:'FEN move counters are invalid.',
 MOVE_ILLEGAL:'The requested move is not legal in this position.',
 SAN_NO_MATCH:'SAN token does not match a legal move.',
 SAN_AMBIGUOUS:'SAN token matches more than one legal move.'
});
