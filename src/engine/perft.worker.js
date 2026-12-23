import { perft } from './movegen.js';
import vectors from '../../fixtures/perft-golden.json';
self.addEventListener('message',event=>{
 const maxDepth=Math.min(4,Math.max(1,event.data?.maxDepth||4)),started=performance.now();
 for(const position of vectors){
  for(let depth=1;depth<=maxDepth;depth++){
   const start=performance.now(),actual=perft(position.fen,depth),elapsedMs=performance.now()-start;
   const expected=position.depths[String(depth)];
   self.postMessage({type:'result',name:position.name,fen:position.fen,depth,expected,actual,elapsedMs,passed:expected===actual});
  }
 }
 self.postMessage({type:'done',elapsedMs:performance.now()-started});
});
