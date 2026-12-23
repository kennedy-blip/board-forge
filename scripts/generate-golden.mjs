import { readFileSync,writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { perft } from '../src/engine/movegen.js';
const vectors=JSON.parse(readFileSync(new URL('../fixtures/perft-golden.json',import.meta.url),'utf8'));
const cargo=spawnSync('cargo',['--version'],{encoding:'utf8'});
if(cargo.status!==0){console.error('Golden regeneration requires an independent Rust toolchain; no fixture was changed.');process.exit(2);}
const build=spawnSync('cargo',['build','--quiet','--locked','--manifest-path','engine-rust/Cargo.toml'],{encoding:'utf8'});
if(build.status!==0){console.error(build.stderr);process.exit(build.status||1);}
const binary=process.platform==='win32'?'engine-rust/target/debug/board-forge-engine.exe':'engine-rust/target/debug/board-forge-engine';
const generated=vectors.map(position=>{
 const depths={};
 for(let depth=1;depth<=4;depth++){
  const js=perft(position.fen,depth),run=spawnSync(binary,[position.fen,String(depth)],{encoding:'utf8'});
  if(run.status!==0)throw new Error('Rust engine failed for '+position.name+' depth '+depth+': '+run.stderr);
  const rust=JSON.parse(run.stdout).nodes;
  if(js!==rust)throw new Error('Independent engine mismatch for '+position.name+' depth '+depth+': JS '+js+' Rust '+rust);
  depths[String(depth)]=js;
 }
 return {...position,depths};
});
const output={generatedAt:new Date().toISOString(),independentAgreement:true,positions:generated};
writeFileSync('fixtures/perft-golden.generated.json',JSON.stringify(output,null,2)+'\n');
console.log('Generated verified perft reference copy after JavaScript/Rust agreement. Existing fixtures were not overwritten.');
