import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
const targets = { Vue:55, JavaScript:14, Rust:12, Java:8, Go:6, GLSL:2.5, CSS:2.5 };
const extensions = { '.vue':'Vue', '.js':'JavaScript', '.mjs':'JavaScript', '.rs':'Rust', '.java':'Java', '.go':'Go', '.glsl':'GLSL', '.css':'CSS' };
const bytes = Object.fromEntries(Object.keys(targets).map(k=>[k,0]));
let typescriptFiles = 0;
async function walk(dir) {
  for (const e of await readdir(dir,{withFileTypes:true})) {
    if (['.git','node_modules','dist','target','vendor','fixtures','docs'].includes(e.name)) continue;
    const p=join(dir,e.name);
    if(e.isDirectory()) await walk(p);
    else {
      if (/\.(ts|tsx|mts|cts)$/.test(e.name) || /^tsconfig.*\.json$/.test(e.name)) typescriptFiles++;
      const lang=extensions[extname(e.name)];
      if(lang) bytes[lang]+=Buffer.byteLength(await readFile(p));
    }
  }
}
await walk('.');
const total=Object.values(bytes).reduce((a,b)=>a+b,0);
const languages=Object.fromEntries(Object.entries(bytes).map(([k,v])=>[k,{bytes:v,percent:total?+(100*v/total).toFixed(2):0,target:targets[k],deviation:total?+(100*v/total-targets[k]).toFixed(2):-targets[k]}]));
const report={languages,totalBytes:total,typescriptFiles,typescriptPercent:typescriptFiles?100:0,generatedAt:new Date().toISOString()};
const reportText=JSON.stringify(report,null,2)+'\n';
await writeFile('source-audit.json',reportText);
try{await writeFile('dist/source-audit.json',reportText);}catch{}
if(typescriptFiles) process.exit(1);
console.log('Source audit written. Language target enforcement begins as implementation phases add sources.');
