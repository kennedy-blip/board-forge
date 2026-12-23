const VALUES={p:100,n:320,b:330,r:500,q:900,k:0};
export function materialCount(board){const total={w:0,b:0};for(const p of board){if(!p)continue;total[p===p.toUpperCase()?'w':'b']+=VALUES[p.toLowerCase()];}return total;}

import { parseFen } from './fen.js';
export function materialLedger(positions){
 let previous=null;
 return positions.map((input,index)=>{
  const p=typeof input==='string'?parseFen(input):input,count=materialCount(p.board);
  const row={ply:index,white:count.w,black:count.b,deltaWhite:previous?count.w-previous.w:0,deltaBlack:previous?count.b-previous.b:0};
  previous=count;return row;
 });
}
