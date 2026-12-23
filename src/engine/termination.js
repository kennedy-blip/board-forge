import { legalMoves,isAttacked } from './movegen.js';
import { parseFen } from './fen.js';
export function positionDescriptor(position){
 const p=typeof position==='string'?parseFen(position):position;
 const ep=p.ep&&legalMoves(p).some(m=>m.enPassant)?p.ep:'-';
 const placement=p.board.reduce((rows,piece,i)=>{const rank=7-Math.floor(i/8),file=i%8;if(!rows[rank])rows[rank]=[];rows[rank][file]=piece;return rows;},[]);
 const placementText=placement.map(row=>{let out='',empty=0;for(const p of row){if(!p)empty++;else{if(empty)out+=empty;empty=0;out+=p;}}if(empty)out+=empty;return out;}).join('/');
 return placementText+'|'+p.side+'|'+(p.castling||'-')+'|'+ep;
}
export function insufficientMaterial(position){
 const p=typeof position==='string'?parseFen(position):position,pieces=p.board.map((piece,square)=>({piece,square})).filter(x=>x.piece&&x.piece.toLowerCase()!=='k');
 if(pieces.length===0)return true;
 if(pieces.length===1&&['b','n'].includes(pieces[0].piece.toLowerCase()))return true;
 if(pieces.length===2&&pieces.every(x=>x.piece.toLowerCase()==='b')&&(pieces[0].piece===pieces[1].piece.toUpperCase()||pieces[0].piece===pieces[1].piece.toLowerCase())){const c=s=>(s%8+Math.floor(s/8))%2;return c(pieces[0].square)===c(pieces[1].square);}
 return false;
}
export function terminationStatus(position,history=[]){
 const p=typeof position==='string'?parseFen(position):position,moves=legalMoves(p),king=p.board.indexOf(p.side==='w'?'K':'k'),check=isAttacked(p,king,p.side==='w'?'b':'w');
 if(moves.length===0)return check?'CHECKMATE':'STALEMATE';
 if(p.halfmove>=100)return 'FIFTY_MOVE';
 const descriptor=positionDescriptor(p),count=history.filter(x=>x===descriptor).length;
 if(count>=2)return 'THREEFOLD';
 if(insufficientMaterial(p))return 'INSUFFICIENT_MATERIAL';
 return 'ONGOING';
}
