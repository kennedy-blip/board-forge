import { legalMoves,applyMove,isAttacked } from './movegen.js';
import { parseFen,serializeFen } from './fen.js';
import { indexToSquare } from './squares.js';
const type=p=>p.toUpperCase()==='P'?'':p.toUpperCase();
export function generateSan(position,move){
 const p=typeof position==='string'?parseFen(position):position,legal=legalMoves(p),piece=p.board[move.from],captured=p.board[move.to]||move.enPassant;
 if(!piece||!legal.some(m=>m.from===move.from&&m.to===move.to&&m.promotion===move.promotion))throw Object.assign(new Error('Move is not legal.'),{code:'MOVE_ILLEGAL'});
 let san='';
 if(move.castle)san=move.castle==='K'?'O-O':'O-O-O';
 else{
  const t=type(piece),same=legal.filter(m=>m.from!==move.from&&m.to===move.to&&p.board[m.from]===piece);
  if(t){san+=t;if(same.length){const sameFile=same.some(m=>m.from%8===move.from%8),sameRank=same.some(m=>Math.floor(m.from/8)===Math.floor(move.from/8));if(!sameFile)san+=String.fromCharCode(97+move.from%8);else if(!sameRank)san+=String(Math.floor(move.from/8)+1);else san+=indexToSquare(move.from);}}
  else if(captured)san+=String.fromCharCode(97+move.from%8);
  if(captured)san+='x';san+=indexToSquare(move.to);if(move.promotion)san+='='+move.promotion.toUpperCase();
 }
 const next=applyMove(p,move),king=next.board.indexOf(next.side==='w'?'K':'k'),check=isAttacked(next,king,p.side);
 if(check)san+=legalMoves(next).length===0?'#':'+';
 return san;
}
export function parseSan(position,token){
 const p=typeof position==='string'?parseFen(position):position,normalized=String(token).replace(/[!?]+$/,'').replace(/0-0-0/g,'O-O-O').replace(/0-0/g,'O-O').replace(/[+#]+$/,'');
 const matches=legalMoves(p).filter(m=>generateSan(p,m).replace(/[+#]+$/,'')===normalized);
 if(matches.length===0)throw Object.assign(new Error('SAN does not match a legal move.'),{code:'SAN_NO_MATCH'});
 if(matches.length>1)throw Object.assign(new Error('SAN is ambiguous.'),{code:'SAN_AMBIGUOUS'});
 return matches[0];
}
