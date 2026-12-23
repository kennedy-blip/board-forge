#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Position {
    pub board: [char; 64],
    pub side: char,
    pub castling: String,
    pub ep: Option<usize>,
    pub halfmove: u32,
    pub fullmove: u32,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Move {
    pub from: usize,
    pub to: usize,
    pub promotion: Option<char>,
    pub en_passant: bool,
    pub castle: Option<char>,
}
impl Move {
    fn new(from:usize,to:usize)->Self{Self{from,to,promotion:None,en_passant:false,castle:None}}
}
pub const START_FEN:&str="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
fn colour(p:char)->char{if p.is_ascii_uppercase(){'w'}else{'b'}}
fn inside(f:i32,r:i32)->bool{f>=0&&f<8&&r>=0&&r<8}
fn square(s:&str)->Result<usize,String>{let b=s.as_bytes();if b.len()!=2||!(b'a'..=b'h').contains(&b[0])||!(b'1'..=b'8').contains(&b[1]){return Err("SQUARE_INVALID".into())}Ok((b[0]-b'a') as usize+((b[1]-b'1') as usize)*8)}
pub fn parse_fen(fen:&str)->Result<Position,String>{
 let fields:Vec<&str>=fen.split_whitespace().collect();if fields.len()!=6{return Err("FEN_FIELD_COUNT".into())}
 let ranks:Vec<&str>=fields[0].split('/').collect();if ranks.len()!=8{return Err("FEN_RANK_COUNT".into())}
 let mut board=['\0';64];
 for (row,rank) in ranks.iter().enumerate(){let mut file=0usize;for ch in rank.chars(){if let Some(n)=ch.to_digit(10){if n==0||n>8{return Err("FEN_RANK_INVALID".into())}file+=n as usize;}else if "prnbqkPRNBQK".contains(ch)&&file<8{board[(7-row)*8+file]=ch;file+=1;}else{return Err("FEN_RANK_INVALID".into())}}if file!=8{return Err("FEN_RANK_INVALID".into())}}
 if board.iter().filter(|&&p|p=='K').count()!=1||board.iter().filter(|&&p|p=='k').count()!=1{return Err("FEN_KINGS".into())}
 let side=fields[1].chars().next().unwrap_or(' ');if fields[1].len()!=1||!['w','b'].contains(&side){return Err("FEN_SIDE".into())}
 let castling=if fields[2]=="-"{String::new()}else{fields[2].to_string()};
 let order="KQkq";let mut last=0usize;for c in castling.chars(){let i=order.find(c).ok_or("FEN_CASTLING")?;if i<last||castling.matches(c).count()!=1{return Err("FEN_CASTLING".into())}last=i+1;}
 let ep=if fields[3]=="-"{None}else{let sq=square(fields[3]).map_err(|_|"FEN_EP")?;let rank=sq/8;if (side=='w'&&rank!=5)||(side=='b'&&rank!=2){return Err("FEN_EP".into())}Some(sq)};
 let halfmove=fields[4].parse::<u32>().map_err(|_|"FEN_COUNTERS")?;let fullmove=fields[5].parse::<u32>().map_err(|_|"FEN_COUNTERS")?;if fullmove<1{return Err("FEN_COUNTERS".into())}
 Ok(Position{board,side,castling,ep,halfmove,fullmove})
}
pub fn serialize_fen(p:&Position)->String{
 let mut ranks=Vec::new();for r in (0..8).rev(){let mut out=String::new();let mut empty=0;for f in 0..8{let x=p.board[r*8+f];if x=='\0'{empty+=1}else{if empty>0{out.push(char::from_digit(empty,10).unwrap());empty=0}out.push(x)}}if empty>0{out.push(char::from_digit(empty,10).unwrap())}ranks.push(out)}
 let castling=if p.castling.is_empty(){"-".to_string()}else{p.castling.clone()};
 let ep=match p.ep{Some(s)=>format!("{}{}",(b'a'+(s%8) as u8) as char,(b'1'+(s/8) as u8) as char),None=>"-".to_string()};
 format!("{} {} {} {} {} {}",ranks.join("/"),p.side,castling,ep,p.halfmove,p.fullmove)
}
const KING_DIRS:[(i32,i32);8]=[(1,0),(1,1),(0,1),(-1,1),(-1,0),(-1,-1),(0,-1),(1,-1)];
const KNIGHT_DIRS:[(i32,i32);8]=[(1,2),(2,1),(2,-1),(1,-2),(-1,-2),(-2,-1),(-2,1),(-1,2)];
pub fn is_attacked(p:&Position,sq:usize,by:char)->bool{
 let f=(sq%8) as i32;let r=(sq/8) as i32;let pd=if by=='w'{1}else{-1};
 for df in [-1,1]{let x=f+df;let y=r-pd;if inside(x,y)&&p.board[(y*8+x) as usize]==if by=='w'{'P'}else{'p'}{return true}}
 for (df,dr) in KNIGHT_DIRS{let x=f+df;let y=r+dr;if inside(x,y)&&p.board[(y*8+x) as usize]==if by=='w'{'N'}else{'n'}{return true}}
 for (df,dr) in KING_DIRS{let x=f+df;let y=r+dr;if inside(x,y)&&p.board[(y*8+x) as usize]==if by=='w'{'K'}else{'k'}{return true}}
 for (i,(df,dr)) in KING_DIRS.iter().enumerate(){let mut x=f+df;let mut y=r+dr;let mut d=1;while inside(x,y){let q=p.board[(y*8+x) as usize];if q!='\0'{if colour(q)==by{let t=q.to_ascii_lowercase();if t=='q'||(i%2==0&&t=='r')||(i%2==1&&t=='b')||(d==1&&t=='k'){return true}}break}x+=df;y+=dr;d+=1}}
 false
}
fn pseudo(p:&Position)->Vec<Move>{
 let mut out=Vec::new();let side=p.side;let dir=if side=='w'{1i32}else{-1};let home=if side=='w'{0usize}else{7usize};
 for from in 0..64{let piece=p.board[from];if piece=='\0'||colour(piece)!=side{continue}let t=piece.to_ascii_lowercase();let f=(from%8) as i32;let r=(from/8) as i32;
 if t=='p'{let nr=r+dir;if inside(f,nr)&&p.board[(nr*8+f) as usize]=='\0'{let to=(nr*8+f) as usize;if nr==0||nr==7{for pr in ['q','r','b','n']{let mut m=Move::new(from,to);m.promotion=Some(pr);out.push(m)}}else{out.push(Move::new(from,to))}let nn=r+2*dir;if r==if side=='w'{1}else{6}&&p.board[(nn*8+f) as usize]=='\0'{out.push(Move::new(from,(nn*8+f) as usize))}}
 for df in [-1,1]{let nf=f+df;let rr=r+dir;if !inside(nf,rr){continue}let to=(rr*8+nf) as usize;let target=p.board[to];if target!='\0'&&colour(target)!=side{if rr==0||rr==7{for pr in ['q','r','b','n']{let mut m=Move::new(from,to);m.promotion=Some(pr);out.push(m)}}else{out.push(Move::new(from,to))}}else if p.ep==Some(to){let mut m=Move::new(from,to);m.en_passant=true;out.push(m)}}}
 else if t=='n'||t=='k'{let dirs=if t=='n'{&KNIGHT_DIRS}else{&KING_DIRS};for (df,dr) in dirs{let x=f+df;let y=r+dr;if inside(x,y){let to=(y*8+x) as usize;let q=p.board[to];if q=='\0'||colour(q)!=side{out.push(Move::new(from,to))}}}}
 else{for (i,(df,dr)) in KING_DIRS.iter().enumerate(){if t=='b'&&i%2==0||t=='r'&&i%2==1{continue}let mut x=f+df;let mut y=r+dr;while inside(x,y){let to=(y*8+x) as usize;let q=p.board[to];if q=='\0'{out.push(Move::new(from,to))}else{if colour(q)!=side{out.push(Move::new(from,to))}break}x+=df;y+=dr}}}
 if t=='k'&&r==if side=='w'{0}else{7}&&f==4&&!is_attacked(p,from,if side=='w'{'b'}else{'w'}){let opp=if side=='w'{'b'}else{'w'};let kr=if side=='w'{'K'}else{'k'};let qr=if side=='w'{'Q'}else{'q'};if p.castling.contains(kr)&&p.board[home*8+5]=='\0'&&p.board[home*8+6]=='\0'&&p.board[home*8+7]==if side=='w'{'R'}else{'r'}&&!is_attacked(p,home*8+5,opp)&&!is_attacked(p,home*8+6,opp){let mut m=Move::new(from,home*8+6);m.castle=Some('K');out.push(m)}if p.castling.contains(qr)&&p.board[home*8+1]=='\0'&&p.board[home*8+2]=='\0'&&p.board[home*8+3]=='\0'&&p.board[home*8]==if side=='w'{'R'}else{'r'}&&!is_attacked(p,home*8+3,opp)&&!is_attacked(p,home*8+2,opp){let mut m=Move::new(from,home*8+2);m.castle=Some('Q');out.push(m)}}
 }
 out
}
pub fn apply_move(position:&Position,m:Move)->Position{
 let mut p=position.clone();let piece=p.board[m.from];let captured=p.board[m.to];let side=p.side;p.board[m.from]='\0';if m.en_passant{let cap=if side=='w'{m.to-8}else{m.to+8};p.board[cap]='\0'}p.board[m.to]=m.promotion.map(|x|if side=='w'{x.to_ascii_uppercase()}else{x}).unwrap_or(piece);
 if let Some(c)=m.castle{let rank=if side=='w'{0}else{7};let rf=rank*8+if c=='K'{7}else{0};let rt=rank*8+if c=='K'{5}else{3};p.board[rt]=p.board[rf];p.board[rf]='\0'}
 if piece.to_ascii_lowercase()=='k'{p.castling.retain(|c|if side=='w'{c!='K'&&c!='Q'}else{c!='k'&&c!='q'})}
 for (sq,right) in [(0,'Q'),(7,'K'),(56,'q'),(63,'k')]{if m.from==sq||m.to==sq{p.castling.retain(|c|c!=right)}}
 p.ep=if piece.to_ascii_lowercase()=='p'&&m.to.abs_diff(m.from)==16{Some((m.from+m.to)/2)}else{None};
 p.halfmove=if piece.to_ascii_lowercase()=='p'||captured!='\0'||m.en_passant{0}else{p.halfmove+1};if side=='b'{p.fullmove+=1}p.side=if side=='w'{'b'}else{'w'};p
}
pub fn legal_moves(p:&Position)->Vec<Move>{let side=p.side;let opp=if side=='w'{'b'}else{'w'};pseudo(p).into_iter().filter(|m|{let n=apply_move(p,*m);let king=n.board.iter().position(|&x|x==if side=='w'{'K'}else{'k'});king.map(|k|!is_attacked(&n,k,opp)).unwrap_or(false)}).collect()}
pub fn perft(p:&Position,depth:u8)->u64{if depth==0{return 1}legal_moves(p).into_iter().map(|m|perft(&apply_move(p,m),depth-1)).sum()}
pub fn perft_fen(fen:&str,depth:u8)->Result<u64,String>{Ok(perft(&parse_fen(fen)?,depth))}
