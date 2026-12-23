import { writeFile } from 'node:fs/promises';
import { START_FEN,parseFen } from '../src/engine/fen.js';
import { legalMoves,perft } from '../src/engine/movegen.js';
const checks=[
 {name:'initial legal move count',expected:20,actual:legalMoves(START_FEN).length},
 {name:'initial perft depth 1',expected:20,actual:perft(START_FEN,1)},
 {name:'initial perft depth 2',expected:400,actual:perft(START_FEN,2)},
 {name:'initial perft depth 3',expected:8902,actual:perft(START_FEN,3)},
 {name:'initial kings',expected:2,actual:parseFen(START_FEN).board.filter(x=>x==='K'||x==='k').length}
];
const report={javascript:{passed:checks.filter(x=>x.expected===x.actual).length,total:checks.length,checks},rust:{status:'not run in this build environment'},relay:{status:'not run in this build environment'}};
await writeFile('parity-report.json',JSON.stringify(report,null,2)+'\n');
if(report.javascript.passed!==report.javascript.total){console.error(report);process.exit(1);}
console.log('JavaScript checks:',report.javascript.passed+'/'+report.javascript.total,'; Rust and relay not run in this build environment.');
