use std::env;
use board_forge_engine::{perft_fen,START_FEN};
fn main(){
 let args:Vec<String>=env::args().skip(1).collect();
 let fen=args.get(0).map(String::as_str).unwrap_or(START_FEN);
 let depth=args.get(1).and_then(|v|v.parse::<u8>().ok()).unwrap_or(1);
 match perft_fen(fen,depth){Ok(nodes)=>println!("{{\"depth\":{},\"nodes\":{}}}",depth,nodes),Err(code)=>{eprintln!("{{\"error\":\"{}\"}}",code);std::process::exit(2)}}
}
