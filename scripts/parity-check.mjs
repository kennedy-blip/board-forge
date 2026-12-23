import { readFileSync,writeFileSync,existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { START_FEN,parseFen } from '../src/engine/fen.js';
import { legalMoves,perft } from '../src/engine/movegen.js';
const vectors=JSON.parse(readFileSync(new URL('../fixtures/perft-golden.json',import.meta.url),'utf8'));
const checks=[
 {name:'initial legal move count',expected:20,actual:legalMoves(START_FEN).length},
 {name:'initial FEN king count',expected:2,actual:parseFen(START_FEN).board.filter(x=>x==='K'||x==='k').length}
];
for(const position of vectors){for(const [depth,expected] of Object.entries(position.depths)){if(Number(depth)>4)continue;checks.push({name:position.name+' depth '+depth,fen:position.fen,depth:Number(depth),expected,actual:perft(position.fen,Number(depth))});}}
const javascript={passed:checks.filter(x=>x.expected===x.actual).length,total:checks.length,checks};
let rust={status:'not run in this build environment'};
const cargo=spawnSync('cargo',['--version'],{encoding:'utf8'});
if(cargo.status===0&&existsSync(new URL('../engine-rust/Cargo.toml',import.meta.url))){
 const build=spawnSync('cargo',['build','--quiet','--locked','--manifest-path','engine-rust/Cargo.toml'],{encoding:'utf8'});
 if(build.status!==0){console.error(build.stderr);process.exit(build.status||1);}
 const binary=process.platform==='win32'?'engine-rust/target/debug/board-forge-engine.exe':'engine-rust/target/debug/board-forge-engine';
 const comparisons=[];
 for(const c of checks.filter(x=>x.fen)){
  const run=spawnSync(binary,[c.fen,String(c.depth)],{encoding:'utf8'});
  if(run.status!==0){comparisons.push({name:c.name,expected:c.actual,actual:null,stderr:run.stderr});continue;}
  const result=JSON.parse(run.stdout);
  comparisons.push({name:c.name,expected:c.actual,actual:result.nodes});
 }
 rust={status:'run',passed:comparisons.filter(x=>x.expected===x.actual).length,total:comparisons.length,comparisons};
}else if(cargo.status===0){rust={status:'not run: Rust reference source not present'};}
const report={javascript,rust,relay:{status:'not run in this build environment'}};
writeFileSync('parity-report.json',JSON.stringify(report,null,2)+'\n');
if(existsSync('dist'))writeFileSync('dist/parity-report.json',JSON.stringify(report,null,2)+'\n');
if(javascript.passed!==javascript.total||rust.status==='run'&&rust.passed!==rust.total){console.error(JSON.stringify(report,null,2));process.exit(1);}
console.log('JavaScript:',javascript.passed+'/'+javascript.total,'; Rust:',rust.status==='run'?rust.passed+'/'+rust.total:rust.status,'; relay:',report.relay.status);
