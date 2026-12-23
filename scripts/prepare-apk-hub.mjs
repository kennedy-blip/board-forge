import { readFile,readdir,mkdir,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { zipSync,strToU8 } from 'fflate';
const root=process.cwd(),entries={};
async function addFile(path,archivePath=path){
 const bytes=await readFile(join(root,path));entries[archivePath]=new Uint8Array(bytes);
}
async function walk(dir){
 for(const item of await readdir(join(root,dir),{withFileTypes:true})){
  const path=join(dir,item.name);
  if(item.isDirectory())await walk(path);else await addFile(path);
 }
}
entries['README-INSTALL.txt']=strToU8('BOARD-FORGE bootstrap instructions.\n\nBootstrap Package — install the CI build for the native app\nNot an installable APK.\n\nUse a verified Android CI artifact for installation. Confirm its SHA-256 against the verification report before installing.\n');
await addFile('THIRD_PARTY_NOTICES.md');
await walk('docs');
const checksums={};for(const [name,bytes] of Object.entries(entries))checksums[name]=createHash('sha256').update(bytes).digest('hex');
const manifest={schemaVersion:1,appVersion:'1.0.0',generatedAtUtc:new Date().toISOString(),entries:checksums};
const manifestText=JSON.stringify(manifest,null,2)+'\n';
entries['hub-manifest.json']=strToU8(manifestText);
const zipped=zipSync(entries,{level:6});
await mkdir('artifacts',{recursive:true});
await writeFile('artifacts/board-forge-bootstrap-package.zip',zipped);
await writeFile('artifacts/hub-manifest.json',manifestText);
try{await writeFile('dist/board-forge-bootstrap-package.zip',zipped);await writeFile('dist/hub-manifest.json',manifestText);}catch{}
console.log('Bootstrap ZIP created. It is not an installable APK.');
