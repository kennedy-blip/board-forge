import { parseFen, serializeFen } from './fen.js';
const KNIGHT=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
const KING=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const colour=p=>p?(p===p.toUpperCase()?'w':'b'):null,inside=(f,r)=>f>=0&&f<8&&r>=0&&r<8;
const enemy=(p,c)=>p&&colour(p)!==c,clone=p=>({...p,board:[...p.board]});
export function isAttacked(p,sq,by){
 const f=sq%8,r=Math.floor(sq/8),pd=by==='w'?1:-1;
 for(const df of [-1,1]){const x=f+df,y=r-pd;if(inside(x,y)&&p.board[y*8+x]===(by==='w'?'P':'p'))return true;}
 for(const [df,dr] of KNIGHT){const x=f+df,y=r+dr;if(inside(x,y)&&p.board[y*8+x]===(by==='w'?'N':'n'))return true;}
 for(const [df,dr] of KING){const x=f+df,y=r+dr;if(inside(x,y)&&p.board[y*8+x]===(by==='w'?'K':'k'))return true;}
 for(let i=0;i<KING.length;i++){const [df,dr]=KING[i];let x=f+df,y=r+dr,d=1;while(inside(x,y)){const q=p.board[y*8+x];if(q){if(colour(q)===by){const t=q.toLowerCase();if(t==='q'||(i%2===0&&t==='r')||(i%2===1&&t==='b')||(d===1&&t==='k'))return true;}break;}x+=df;y+=dr;d++;}}
 return false;
}
function pseudo(p){
 const out=[],s=p.side,dir=s==='w'?1:-1,home=s==='w'?0:7,add=(from,to,promotion=null,extra={})=>out.push({from,to,promotion,...extra});
 for(let from=0;from<64;from++){const piece=p.board[from];if(!piece||colour(piece)!==s)continue;const t=piece.toLowerCase(),f=from%8,r=Math.floor(from/8);
 if(t==='p'){const nr=r+dir;if(inside(f,nr)&&!p.board[nr*8+f]){if(nr===0||nr===7)for(const pr of ['q','r','b','n'])add(from,nr*8+f,pr);else add(from,nr*8+f);const nn=r+2*dir;if(r===(s==='w'?1:6)&&!p.board[nn*8+f])add(from,nn*8+f);}
 for(const df of [-1,1]){const nf=f+df,rr=r+dir;if(!inside(nf,rr))continue;const to=rr*8+nf;if(enemy(p.board[to],s)){if(rr===0||rr===7)for(const pr of ['q','r','b','n'])add(from,to,pr);else add(from,to);}else if(p.ep===String.fromCharCode(97+nf)+(rr+1))add(from,to,null,{enPassant:true});}}
 else if(t==='n'||t==='k'){for(const [df,dr] of (t==='n'?KNIGHT:KING)){const x=f+df,y=r+dr;if(inside(x,y)){const to=y*8+x;if(!p.board[to]||enemy(p.board[to],s))add(from,to);}}}
 else{const dirs=t==='b'?KING.filter((_,i)=>i%2===1):t==='r'?KING.filter((_,i)=>i%2===0):KING;for(const [df,dr] of dirs){let x=f+df,y=r+dr;while(inside(x,y)){const to=y*8+x;if(!p.board[to])add(from,to);else{if(enemy(p.board[to],s))add(from,to);break;}x+=df;y+=dr;}}}
 if(t==='k'&&r===home&&f===4&&!isAttacked(p,from,s==='w'?'b':'w')){const opp=s==='w'?'b':'w',kr=s==='w'?'K':'k',qr=s==='w'?'Q':'q';if(p.castling.includes(kr)&&!p.board[home*8+5]&&!p.board[home*8+6]&&p.board[home*8+7]===(s==='w'?'R':'r')&&!isAttacked(p,home*8+5,opp)&&!isAttacked(p,home*8+6,opp))add(from,home*8+6,null,{castle:'K'});if(p.castling.includes(qr)&&!p.board[home*8+1]&&!p.board[home*8+2]&&!p.board[home*8+3]&&p.board[home*8]===(s==='w'?'R':'r')&&!isAttacked(p,home*8+3,opp)&&!isAttacked(p,home*8+2,opp))add(from,home*8+2,null,{castle:'Q'});}
 }
 return out;
}
export function applyMove(position,m){const p=clone(position),piece=p.board[m.from],captured=p.board[m.to],s=p.side;p.board[m.from]=null;if(m.enPassant)p.board[m.to+(s==='w'?-8:8)]=null;p.board[m.to]=m.promotion?(s==='w'?m.promotion.toUpperCase():m.promotion):piece;if(m.castle){const rank=s==='w'?0:7,rf=rank*8+(m.castle==='K'?7:0),rt=rank*8+(m.castle==='K'?5:3);p.board[rt]=p.board[rf];p.board[rf]=null;}if(piece.toLowerCase()==='k')p.castling=p.castling.replace(s==='w'?/[KQ]/g:/[kq]/g,'');for(const [sq,right] of [[0,'Q'],[7,'K'],[56,'q'],[63,'k']])if(m.from===sq||m.to===sq)p.castling=p.castling.replace(right,'');p.ep=piece.toLowerCase()==='p'&&Math.abs(m.to-m.from)===16?String.fromCharCode(97+m.from%8)+(s==='w'?3:6):'-';p.halfmove=piece.toLowerCase()==='p'||captured||m.enPassant?0:p.halfmove+1;if(s==='b')p.fullmove++;p.side=s==='w'?'b':'w';return p;}
export function legalMoves(input){const p=typeof input==='string'?parseFen(input):input,s=p.side,o=s==='w'?'b':'w';return pseudo(p).filter(m=>{const n=applyMove(p,m),k=n.board.indexOf(s==='w'?'K':'k');return k>=0&&!isAttacked(n,k,o);}).sort((a,b)=>a.from-b.from||a.to-b.to||(['q','r','b','n'].indexOf(a.promotion)-['q','r','b','n'].indexOf(b.promotion)));}
export function playUci(fen,uci){const p=parseFen(fen),m=legalMoves(p).find(x=>String.fromCharCode(97+x.from%8)+(Math.floor(x.from/8)+1)+String.fromCharCode(97+x.to%8)+(Math.floor(x.to/8)+1)+(x.promotion||'')===uci);if(!m)throw Object.assign(new Error('Move is not legal in this position.'),{code:'MOVE_ILLEGAL'});return serializeFen(applyMove(p,m));}
export function perft(fen,depth){if(depth===0)return 1;const p=typeof fen==='string'?parseFen(fen):fen;let n=0;for(const m of legalMoves(p))n+=perft(applyMove(p,m),depth-1);return n;}
