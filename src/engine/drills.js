import { indexToSquare,squareToIndex,squareColour } from './squares.js';
const KNIGHT=[[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
export function xorshift32(seed){let state=seed>>>0||0x6d2b79f5;return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return state>>>0;};}
export function knightDistance(from,to){
 const start=typeof from==='string'?squareToIndex(from):from,target=typeof to==='string'?squareToIndex(to):to;
 const distance=Array(64).fill(-1),queue=[start];distance[start]=0;
 for(let head=0;head<queue.length;head++){const sq=queue[head];if(sq===target)return distance[sq];const f=sq%8,r=Math.floor(sq/8);for(const [df,dr] of KNIGHT){const x=f+df,y=r+dr;if(x<0||x>7||y<0||y>7)continue;const next=y*8+x;if(distance[next]===-1){distance[next]=distance[sq]+1;queue.push(next);}}}
 return -1;
}
export function createDrillSession(mode,{seed,count=10}={}){
 if(!['square','colour','knight'].includes(mode))throw new RangeError('Unknown Square Vision drill mode.');
 if(!Number.isInteger(count)||count<1||count>100)throw new RangeError('Drill count must be 1–100.');
 const actualSeed=seed===undefined?crypto.getRandomValues(new Uint32Array(1))[0]:seed;
 const random=xorshift32(actualSeed),pick=()=>random()%64;
 const prompts=Array.from({length:count},()=>{const from=pick();if(mode==='square')return {from:indexToSquare(from),answer:indexToSquare(from)};if(mode==='colour')return {square:indexToSquare(from),answer:squareColour(from)};const to=pick();return {from:indexToSquare(from),to:indexToSquare(to),answer:knightDistance(from,to)};});
 return {mode,seed:actualSeed>>>0,prompts};
}
export function scoreDrill(attempts,elapsedMs,seed){
 const total=attempts.length,correct=attempts.filter(a=>a.correct).length;
 return {kind:'drillResult',mode:attempts[0]?.mode||'square',attempts:total,correct,accuracy:total?correct/total:0,elapsedMs:Math.max(0,Math.round(elapsedMs)),seed,atMs:Date.now()};
}
