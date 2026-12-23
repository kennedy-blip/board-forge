import { unzipSync,strFromU8 } from 'fflate';
import { parseFen } from '../engine/fen.js';
const EXPECTED=['manifest.json','library.json','moves.json','positions.json','settings.json'];
async function hash(bytes){const digest=await crypto.subtle.digest('SHA-256',bytes);return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');}
function safePath(name){return !!name&&!name.startsWith('/')&&!name.includes('\\')&&!name.includes('\0')&&!name.split('/').includes('..')&&!name.split('/').includes('.');}
export function inspectBackupZip(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input),view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const min=Math.max(0,bytes.length-65557);let eocd=-1;
 for(let i=bytes.length-22;i>=min;i--)if(view.getUint32(i,true)===0x06054b50){eocd=i;break;}
 if(eocd<0)throw new Error('BACKUP_ZIP_DIRECTORY_MISSING');
 const count=view.getUint16(eocd+10,true),directorySize=view.getUint32(eocd+12,true),directoryOffset=view.getUint32(eocd+16,true);
 if(count!==5||directoryOffset+directorySize>bytes.length)throw new Error('BACKUP_ZIP_ENTRY_COUNT');
 const names=new Set();let offset=directoryOffset,total=0;
 for(let i=0;i<count;i++){
  if(view.getUint32(offset,true)!==0x02014b50)throw new Error('BACKUP_ZIP_DIRECTORY_INVALID');
  const uncompressed=view.getUint32(offset+24,true),nameLength=view.getUint16(offset+28,true),extraLength=view.getUint16(offset+30,true),commentLength=view.getUint16(offset+32,true);
  if(uncompressed===0xffffffff)throw new Error('BACKUP_ZIP64_UNSUPPORTED');
  const name=new TextDecoder().decode(bytes.subarray(offset+46,offset+46+nameLength));
  if(!safePath(name)||!EXPECTED.includes(name)||names.has(name))throw new Error('BACKUP_PATH_REJECTED');
  if(uncompressed>10*1024*1024)throw new Error('BACKUP_ENTRY_LIMIT');
  total+=uncompressed;if(total>25*1024*1024)throw new Error('BACKUP_TOTAL_LIMIT');
  names.add(name);offset+=46+nameLength+extraLength+commentLength;
 }
 if(names.size!==EXPECTED.length||EXPECTED.some(name=>!names.has(name)))throw new Error('BACKUP_ENTRY_SET_INVALID');
 return {names:[...names],uncompressedBytes:total};
}
export async function readBackupZip(input){
 const bytes=input instanceof Uint8Array?input:new Uint8Array(input);inspectBackupZip(bytes);
 const files=unzipSync(bytes),decoded={};
 for(const name of EXPECTED){if(!files[name])throw new Error('BACKUP_ENTRY_MISSING');decoded[name]=strFromU8(files[name]);}
 const manifest=JSON.parse(decoded['manifest.json']);
 if(manifest.schemaVersion!==1||!manifest.sha256)throw new Error('BACKUP_MANIFEST_INVALID');
 for(const name of EXPECTED.filter(x=>x!=='manifest.json'))if(await hash(files[name])!==manifest.sha256[name])throw new Error('BACKUP_CHECKSUM_MISMATCH:'+name);
 const result={manifest,library:JSON.parse(decoded['library.json']),moves:JSON.parse(decoded['moves.json']),positions:JSON.parse(decoded['positions.json']),settings:JSON.parse(decoded['settings.json'])};
 if(!Array.isArray(result.library)||!Array.isArray(result.moves)||!Array.isArray(result.positions)||!Array.isArray(result.settings))throw new Error('BACKUP_RECORD_SHAPE_INVALID');
 const gameIds=new Set(result.library.filter(x=>x.kind==='game').map(x=>x.id));
 if(result.library.some(x=>!['game','collection'].includes(x.kind))||result.library.some(x=>x.kind==='game'&&(typeof x.title!=='string'||x.title.length>200||x.plyCount>2000))||result.moves.some(x=>x.kind!=='ply'||!gameIds.has(x.gameId)||!Number.isInteger(x.plyIndex)||x.comment?.length>5000)||result.positions.some(x=>!['position','line','drillResult'].includes(x.kind)||(x.kind==='position'&&x.name?.length>120)||(x.kind==='line'&&x.plies?.length>400))||result.settings.some(x=>x.kind!=='setting'||/token|passphrase|secret/i.test(x.key||'')))throw new Error('BACKUP_RECORD_VALIDATION_FAILED');
 for(const position of result.positions.filter(x=>x.kind==='position'))parseFen(position.fen);
 const counts={library:result.library.length,moves:result.moves.length,positions:result.positions.length,settings:result.settings.length};
 for(const [key,value] of Object.entries(counts))if(manifest.counts?.[key]!==value)throw new Error('BACKUP_COUNT_MISMATCH:'+key);
 return result;
}
