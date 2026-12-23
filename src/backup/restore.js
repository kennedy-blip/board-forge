import { STORE_NAMES } from '../db/schema.js';
import { readBackupZip } from './zip-read.js';
function requestResult(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
function done(tx){return new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('Restore transaction aborted'));tx.onerror=()=>reject(tx.error||new Error('Restore transaction failed'));});}
export async function previewBackup(bytes){const backup=await readBackupZip(bytes);return {backup,counts:backup.manifest.counts,exportedAtUtc:backup.manifest.exportedAtUtc};}
export async function applyBackup(db,backup,mode='merge'){
 if(!['merge','replace'].includes(mode))throw new TypeError('Restore mode must be merge or replace.');
 const incoming={library:backup.library,moves:backup.moves,positions:backup.positions,revisions:[],vaultState:backup.settings};
 const tx=db.transaction(STORE_NAMES,'readwrite'),finished=done(tx);
 const names=STORE_NAMES.map(name=>requestResult(tx.objectStore(name).getAll()));const values=await Promise.all(names),current=Object.fromEntries(STORE_NAMES.map((name,index)=>[name,values[index]]));
 for(const name of STORE_NAMES){
  const store=tx.objectStore(name),records=incoming[name]||[];
  if(mode==='replace'){store.clear();for(const record of records)store.put(record);continue;}
  const keyPath=name==='vaultState'?'key':'id',map=new Map(current[name].map(record=>[record[keyPath],record]));
  for(const record of records){const local=map.get(record[keyPath]);if(!local||(record.rev||0)>(local.rev||0))store.put(record);}
 }
 await finished;
 return {mode,library:incoming.library.length,moves:incoming.moves.length,positions:incoming.positions.length,settings:incoming.vaultState.length};
}
