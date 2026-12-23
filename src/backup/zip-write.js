import { zipSync,strToU8 } from 'fflate';
import { readAll } from '../db/repository.js';
async function hash(bytes){const digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
export async function createBackup(db){
 const [library,moves,positions,vaultState]=await Promise.all([readAll(db,'library'),readAll(db,'moves'),readAll(db,'positions'),readAll(db,'vaultState')]);
 const settings=vaultState.filter(item=>item.kind==='setting'&&!/token|passphrase|secret/i.test(item.key||''));
 const entries={
  'library.json':strToU8(JSON.stringify(library)),
  'moves.json':strToU8(JSON.stringify(moves)),
  'positions.json':strToU8(JSON.stringify(positions)),
  'settings.json':strToU8(JSON.stringify(settings))
 };
 const checksums={};for(const [name,bytes] of Object.entries(entries))checksums[name]=await hash(bytes);
 const manifest={schemaVersion:1,appVersion:'1.0.0',exportedAtUtc:new Date().toISOString(),counts:{library:library.length,moves:moves.length,positions:positions.length,settings:settings.length},sha256:checksums};
 entries['manifest.json']=strToU8(JSON.stringify(manifest,null,2));
 return {bytes:zipSync(entries,{level:6}),manifest};
}
