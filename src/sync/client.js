import { deriveVaultKey,createVaultSalt } from './crypto.js';
import { createEnvelope,openEnvelope } from './envelope.js';
import { validateRelayOrigin } from './url-policy.js';
import { retryDelay } from './backoff.js';
import { listSyncQueue,removeSyncQueueEntries,updateSyncQueueEntry,getSyncCursor,setSyncCursor,applyRemoteRecord } from '../db/repository.js';
const RESOURCES=['library','moves','positions'];
function workspaceValid(value){return /^[a-f0-9-]{36}$/.test(value);}
function retryAfterValue(header){if(!header)return null;const seconds=Number(header);if(Number.isFinite(seconds))return seconds;const date=Date.parse(header);return Number.isNaN(date)?null:Math.max(0,(date-Date.now())/1000);}
async function markRetry(db,entries,errorCode,retryAfterSeconds,random){
 for(const entry of entries){const previous=entry.attempts||0,attempts=previous+1;await updateSyncQueueEntry(db,entry,{attempts,nextAttemptAtMs:Date.now()+retryDelay(previous,{random,retryAfterSeconds}),lastErrorCode:errorCode});}
}
export async function pushSyncQueue(db,{origin,workspaceId,token,passphrase,salt,fetchImpl=fetch,random=Math.random}){
 const relay=validateRelayOrigin(origin);if(!workspaceValid(workspaceId))throw Object.assign(new Error('Workspace ID is invalid.'),{code:'SYNC_WORKSPACE_INVALID'});
 if(typeof token!=='string'||token.length<1)throw new TypeError('Relay bearer token is required.');
 const key=await deriveVaultKey(passphrase,salt),queue=await listSyncQueue(db),summary={accepted:0,remaining:queue.length,rejected:0};
 for(const resource of RESOURCES){
  const entries=queue.filter(item=>item.resource===resource).slice(0,500);if(!entries.length)continue;
  const operations=[];for(const entry of entries){const envelope=await createEnvelope(entry.record,key,workspaceId,entry.operationId);operations.push({operationId:entry.operationId,payload:envelope.payload});}
  let response;
  try{response=await fetchImpl(relay+'/v1/'+resource+'/'+workspaceId+'/operations',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({operations})});}
  catch(error){await markRetry(db,entries,'SYNC_NETWORK_ERROR',null,random);throw Object.assign(new Error('Relay request failed.'),{code:'SYNC_NETWORK_ERROR'});}
  if(!response.ok){await markRetry(db,entries,'SYNC_HTTP_'+response.status,retryAfterValue(response.headers.get('Retry-After')),random);throw Object.assign(new Error('Relay returned HTTP '+response.status),{code:'SYNC_HTTP_ERROR',status:response.status});}
  const result=await response.json(),accepted=new Set((result.accepted||[]).filter(x=>['stored','duplicate'].includes(x.status)).map(x=>x.operationId)),rejected=new Map((result.rejected||[]).map(x=>[x.operationId,x.reason]));
  const remove=entries.filter(x=>accepted.has(x.operationId)).map(x=>x.key);await removeSyncQueueEntries(db,remove);summary.accepted+=remove.length;
  for(const entry of entries){if(rejected.has(entry.operationId)){summary.rejected++;await markRetry(db,[entry],rejected.get(entry.operationId),null,random);}}
 }
 summary.remaining=(await listSyncQueue(db)).length;return summary;
}
export async function pullSyncRecords(db,{origin,workspaceId,token,passphrase,salt,fetchImpl=fetch}){
 const relay=validateRelayOrigin(origin);if(!workspaceValid(workspaceId))throw Object.assign(new Error('Workspace ID is invalid.'),{code:'SYNC_WORKSPACE_INVALID'});
 const key=await deriveVaultKey(passphrase,salt),summary={received:0,conflicts:0};
 for(const resource of RESOURCES){
  let cursor=await getSyncCursor(db,resource,workspaceId),hasMore=true;
  while(hasMore){
   const response=await fetchImpl(relay+'/v1/'+resource+'/'+workspaceId+'/operations?after='+cursor+'&limit=500',{headers:{Authorization:'Bearer '+token}});
   if(!response.ok)throw Object.assign(new Error('Relay returned HTTP '+response.status),{code:'SYNC_HTTP_ERROR',status:response.status});
   const result=await response.json(),operations=result.operations||[];if(!operations.length){hasMore=false;continue;}
   for(const operation of operations){
    const record=await openEnvelope(operation.payload,key,workspaceId,operation.operationId),decision=await applyRemoteRecord(db,resource,record);
    if(decision.conflict)summary.conflicts++;summary.received++;cursor=Math.max(cursor,operation.seq);
   }
   await setSyncCursor(db,resource,workspaceId,cursor);if(operations.length<500)hasMore=false;
  }
 }
 return summary;
}
export async function syncOnce(db,config,options={}){
 const pushed=await pushSyncQueue(db,{...config,...options}),pulled=await pullSyncRecords(db,{...config,...options});return {pushed,pulled};
}

export async function getOrCreateVaultSalt(db){
 const tx=db.transaction('vaultState','readwrite'),store=tx.objectStore('vaultState'),request=store.get('sync-salt');
 let salt;
 const done=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'));tx.onerror=()=>reject(tx.error||new Error('IndexedDB transaction failed'));});
 request.onsuccess=()=>{if(request.result?.value){salt=new Uint8Array(request.result.value);}else{salt=createVaultSalt();store.put({key:'sync-salt',kind:'setting',value:Array.from(salt),rev:1,updatedMs:Date.now()});}};
 await done;return salt;
}
