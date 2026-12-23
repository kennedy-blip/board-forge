import { START_FEN } from './fen.js';
import { playUci } from './movegen.js';
import { positionDescriptor } from './termination.js';
export function buildOpeningCartulary(games,{maxPlies=12}={}){
 const nodes=new Map();
 for(const game of games){if(game.kind&&game.kind!=='game')continue;let fen=game.startFen||START_FEN;const plies=(game.plies||[]).slice(0,maxPlies);let sequence=[];
  for(const ply of plies){try{fen=playUci(fen,ply.uci);}catch{break;}sequence.push(ply.san);const descriptor=positionDescriptor(fen),key=descriptor+'|'+sequence.join(' ');let node=nodes.get(key);if(!node){node={key,descriptor,sequence:[...sequence],games:0,whiteWins:0,blackWins:0,draws:0,unknown:0};nodes.set(key,node);}node.games++;if(game.result==='1-0')node.whiteWins++;else if(game.result==='0-1')node.blackWins++;else if(game.result==='1/2-1/2')node.draws++;else node.unknown++;
  }
 }
 return {sampleSize:games.filter(g=>!g.kind||g.kind==='game').length,nodes:[...nodes.values()].sort((a,b)=>a.sequence.length-b.sequence.length||a.sequence.join(' ').localeCompare(b.sequence.join(' ')))};
}
