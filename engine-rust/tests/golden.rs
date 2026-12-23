use board_forge_engine::{parse_fen,perft_fen,serialize_fen,START_FEN};
#[test]
fn initial_fen_round_trip(){let p=parse_fen(START_FEN).unwrap();assert_eq!(serialize_fen(&p),START_FEN);}
#[test]
fn published_perft_vectors_depth_one_to_four(){
 let cases=[
 ("Initial position","rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",[20,400,8902,197281]),
 ("Kiwipete","r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",[48,2039,97862,4085603]),
 ("Position 3","8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",[14,191,2812,43238]),
 ("Position 4","r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",[6,264,9467,422333]),
 ("Position 5","rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",[44,1486,62379,2103487]),
 ("Position 6","r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10",[46,2079,89890,3894594])
 ];
 for (name,fen,expected) in cases {for depth in 1..=4 {assert_eq!(perft_fen(fen,depth).unwrap(),expected[(depth-1) as usize],"{} depth {}",name,depth);}}
}
#[test]
fn fen_reports_missing_kings(){assert_eq!(parse_fen("8/8/8/8/8/8/8/8 w - - 0 1").unwrap_err(),"FEN_KINGS");}

#[test]
fn published_depth_five_reference_vectors(){
 let initial="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
 let position_three="8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1";
 assert_eq!(perft_fen(initial,5).unwrap(),4865609);
 assert_eq!(perft_fen(position_three,5).unwrap(),674624);
}
