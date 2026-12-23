import { DB_NAME,DB_VERSION,STORE_NAMES } from './schema.js';
import { migrate,verifySchema } from './migrations.js';
import { parseFen } from '../engine/fen.js';
import { playUci } from '../engine/movegen.js';
import { resolveRecordConflict } from '../sync/conflicts.js';
const LIMITS={title:200,tagName:64,tagValue:500,comment:5000,positionName:120,linePlies:400,gamesPerImport:5000,pliesPerGame:2000,collectionName:100};
const now=()=>Date.now(),uuid=()=>crypto.randomUUID();
const requestResult=req=>new Promise((resolve,reject)=>{req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
function transactionDone(tx){return new Promise((resolve,reject)=>{tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error||new Error('IndexedDB transaction aborted'));tx.onerror=()=>reject(tx.error||new Error('IndexedDB transaction failed'));});}
function validateTags(tags=[]){
 if(!Array.isArray(tags))throw new TypeError('Tags must be an array.');
 for(const tag of tags){if(typeof tag.name!=='string'||tag.name.length<1||tag.name.length>LIMITS.tagName||typeof tag.value!=='string'||tag.value.length>LIMITS.tagValue)throw new RangeError('PGN tag exceeds its documented limit.');}
}
function titleFrom(tags,title){if(title&&title.length>0)return title.slice(0,LIMITS.title);const get=n=>tags.find(t=>t.name===n)?.value;return [get('White'),get('Black'),get('Event')].filter(Boolean).join(' — ').slice(0,LIMITS.title)||'Untitled game';}
const revisionStates=new WeakMap();
function writeRevisionNow(tx,state,resource,entityId,action,payload){
 const seq=++state.next;tx.objectStore('revisions').put({id:uuid(),kind:'op',resource,entityId,action,seq,payload,createdAtMs:now(),rev:1,updatedMs:now()});
 tx.objectStore('vaultState').put({key:'revision-seq',kind:'setting',value:seq,rev:1,updatedMs:now()});
}
function writeRevision(tx,resource,entityId,action,payload){
 let state=revisionStates.get(tx);
 if(!state){
  state={loaded:false,next:0,pending:[]};revisionStates.set(tx,state);
  const req=tx.objectStore('vaultState').get('revision-seq');
  req.onsuccess=()=>{state.next=req.result?.value||0;state.loaded=true;for(const item of state.pending)writeRevisionNow(tx,state,...item);state.pending=[];};
 }
 const item=[resource,entityId,action,payload];
 if(state.loaded)writeRevisionNow(tx,state,...item);else state.pending.push(item);
}
function queueRecord(tx,resource,record){
 const operationId=uuid();tx.objectStore('vaultState').put({key:'queue:'+operationId,kind:'queue',operationId,resource,attempts:0,nextAttemptAtMs:now(),lastErrorCode:null,record,rev:1,updatedMs:now()});
}
export function openVault(indexedDBImpl=globalThis.indexedDB){
 if(!indexedDBImpl) return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
 return new Promise((resolve,reject)=>{
  const request=indexedDBImpl.open(DB_NAME,DB_VERSION);
  request.onupgradeneeded=event=>{try{migrate(request.result,request.transaction,event.oldVersion);}catch(error){request.transaction.abort();reject(error);}};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(new Error('BOARD_FORGE_DATABASE_BLOCKED'));
  request.onsuccess=()=>{const db=request.result;try{verifySchema(db);}catch(error){db.close();reject(error);return;}db.onversionchange=()=>db.close();resolve(db);};
 });
}
export async function readAll(db,storeName){if(!STORE_NAMES.includes(storeName))throw new Error('Unknown object store.');const tx=db.transaction(storeName,'readonly');const done=transactionDone(tx);const rows=await requestResult(tx.objectStore(storeName).getAll());await done;return rows;}
export async function addGameWithPlies(db,input,{syncEnabled=false}={}){
 const tags=input.tags||[];validateTags(tags);
 if(tags.length>100)throw new RangeError('Too many tags.');
 if(input.result&&!['1-0','0-1','1/2-1/2','*'].includes(input.result))throw new RangeError('Invalid game result.');
 const plies=input.plies||[];if(plies.length>LIMITS.pliesPerGame)throw new RangeError('Game exceeds the 2,000-ply limit.');
 const stamp=now(),game={id:input.id||uuid(),kind:'game',title:titleFrom(tags,input.title),tags,result:input.result||'*',startFen:input.startFen||null,plyCount:plies.length,collectionId:input.collectionId||null,source:input.source||'import',createdMs:stamp,rev:1,updatedMs:stamp};
 const records=plies.map((ply,index)=>({id:ply.id||uuid(),kind:'ply',gameId:game.id,plyIndex:index+1,san:String(ply.san||''),uci:String(ply.uci||''),fenAfter:String(ply.fenAfter||''),halfmove:Number(ply.halfmove||0),fullmove:Number(ply.fullmove||1),comment:String(ply.comment||''),nag:ply.nag??null,variationOf:ply.variationOf??null,parentPlyIndex:ply.parentPlyIndex??null,rev:1,updatedMs:stamp}));
 for(const ply of records)if(ply.comment.length>LIMITS.comment)throw new RangeError('Move comment exceeds 5,000 characters.');
 const tx=db.transaction(['library','moves','revisions','vaultState'],'readwrite'),done=transactionDone(tx);
 tx.objectStore('library').add(game);for(const ply of records)tx.objectStore('moves').add(ply);
 writeRevision(tx,'library',game.id,'upsert',game);for(const ply of records)writeRevision(tx,'moves',ply.id,'upsert',ply);
 if(syncEnabled){queueRecord(tx,'library',game);for(const ply of records)queueRecord(tx,'moves',ply);}
 await done;return {game,plies:records};
}
export async function deleteGame(db,gameId,{syncEnabled=false}={}){
 const tx=db.transaction(['library','moves','revisions','vaultState'],'readwrite'),done=transactionDone(tx),library=tx.objectStore('library'),moves=tx.objectStore('moves');
 const gameReq=library.get(gameId),pliesReq=moves.index('byGame').getAll(gameId);
 const [game,plies]=await Promise.all([requestResult(gameReq),requestResult(pliesReq)]);
 if(!game){tx.abort();await done.catch(()=>{});return false;}
 library.delete(gameId);for(const ply of plies)moves.delete(ply.id);
 writeRevision(tx,'library',gameId,'delete',{id:gameId});for(const ply of plies)writeRevision(tx,'moves',ply.id,'delete',{id:ply.id});
 if(syncEnabled){queueRecord(tx,'library',{id:gameId,kind:'game',deleted:true,rev:(game.rev||0)+1,updatedMs:now()});for(const ply of plies)queueRecord(tx,'moves',{id:ply.id,kind:'ply',deleted:true,rev:(ply.rev||0)+1,updatedMs:now()});}
 await done;return true;
}
export async function saveAnnotation(db,plyId,{comment,nag},{syncEnabled=false}={}){
 if(typeof comment!=='string'||comment.length>LIMITS.comment)throw new RangeError('Move comment exceeds 5,000 characters.');
 const tx=db.transaction(['moves','revisions','vaultState'],'readwrite'),done=transactionDone(tx),store=tx.objectStore('moves'),req=store.get(plyId);
 const result=await requestResult(req);if(!result){tx.abort();await done.catch(()=>{});throw new Error('MOVE_NOT_FOUND');}
 result.comment=comment;result.nag=nag??null;result.rev+=1;result.updatedMs=now();store.put(result);writeRevision(tx,'moves',plyId,'upsert',result);if(syncEnabled)queueRecord(tx,'moves',result);await done;return result;
}
export async function savePosition(db,{name,fen,note=''},{syncEnabled=false}={}){
 if(typeof name!=='string'||name.length<1||name.length>LIMITS.positionName)throw new RangeError('Position name must be 1–120 characters.');
 if(typeof note!=='string'||note.length>2000)throw new RangeError('Position note exceeds 2,000 characters.');
 const p=parseFen(fen),normalized=[fen.split(' ')[0],p.side,p.castling||'-',p.ep||'-'].join('|'),record={id:uuid(),kind:'position',name,fen,note,fenKey:normalized,rev:1,updatedMs:now()};
 const tx=db.transaction(['positions','revisions','vaultState'],'readwrite'),done=transactionDone(tx);tx.objectStore('positions').add(record);writeRevision(tx,'positions',record.id,'upsert',record);if(syncEnabled)queueRecord(tx,'positions',record);await done;return record;
}
export async function saveLine(db,{name,startFen,plies,note=''},{syncEnabled=false}={}){
 if(!Array.isArray(plies)||plies.length>LIMITS.linePlies)throw new RangeError('Saved line is limited to 400 plies.');
 if(typeof name!=='string'||!name.trim())throw new TypeError('A line name is required.');
 let fen=startFen;for(const uci of plies)fen=playUci(fen,uci);
 const record={id:uuid(),kind:'line',name:name.slice(0,120),startFen,plies:[...plies],note:String(note).slice(0,2000),rev:1,updatedMs:now()};
 const tx=db.transaction(['positions','revisions','vaultState'],'readwrite'),done=transactionDone(tx);tx.objectStore('positions').add(record);writeRevision(tx,'positions',record.id,'upsert',record);if(syncEnabled)queueRecord(tx,'positions',record);await done;return record;
}
export { LIMITS };

export async function listGames(db){
 const tx=db.transaction('library','readonly'),done=transactionDone(tx);
 const games=await requestResult(tx.objectStore('library').index('byKind').getAll('game'));
 await done;return games.sort((a,b)=>b.updatedMs-a.updatedMs);
}
export async function getGameWithPlies(db,gameId){
 const tx=db.transaction(['library','moves'],'readonly'),done=transactionDone(tx);
 const gameReq=tx.objectStore('library').get(gameId),pliesReq=tx.objectStore('moves').index('byGame').getAll(gameId);
 const [game,plies]=await Promise.all([requestResult(gameReq),requestResult(pliesReq)]);await done;
 if(!game||game.kind!=='game')return null;
 return {game,plies:plies.sort((a,b)=>a.plyIndex-b.plyIndex)};
}
export async function createCollection(db,name){
 if(typeof name!=='string'||name.trim().length<1||name.length>LIMITS.collectionName)throw new RangeError('Collection name must be 1–100 characters.');
 const stamp=now(),record={id:uuid(),kind:'collection',name:name.trim(),rev:1,updatedMs:stamp};
 const tx=db.transaction(['library','revisions','vaultState'],'readwrite'),done=transactionDone(tx);
 tx.objectStore('library').add(record);writeRevision(tx,'library',record.id,'upsert',record);await done;return record;
}
export async function updateGameTags(db,gameId,tags){
 validateTags(tags);
 const tx=db.transaction(['library','revisions','vaultState'],'readwrite'),done=transactionDone(tx),store=tx.objectStore('library'),req=store.get(gameId);
 const game=await requestResult(req);if(!game||game.kind!=='game'){tx.abort();await done.catch(()=>{});throw new Error('GAME_NOT_FOUND');}
 game.tags=tags;game.title=titleFrom(tags,game.title);game.rev+=1;game.updatedMs=now();store.put(game);writeRevision(tx,'library',gameId,'upsert',game);await done;return game;
}

export async function listSyncQueue(db){
 return (await readAll(db,'vaultState')).filter(item=>item.kind==='queue').sort((a,b)=>a.nextAttemptAtMs-b.nextAttemptAtMs);
}
export async function removeSyncQueueEntries(db,keys){
 if(!keys.length)return;const tx=db.transaction('vaultState','readwrite'),done=transactionDone(tx),store=tx.objectStore('vaultState');for(const key of keys)store.delete(key);await done;
}
export async function updateSyncQueueEntry(db,entry,patch){
 const tx=db.transaction('vaultState','readwrite'),done=transactionDone(tx);tx.objectStore('vaultState').put({...entry,...patch,updatedMs:now()});await done;
}
export async function getSyncCursor(db,resource,workspaceId){
 const tx=db.transaction('vaultState','readonly'),done=transactionDone(tx),record=await requestResult(tx.objectStore('vaultState').get('cursor:'+resource+':'+workspaceId));await done;return record?.value||0;
}
export async function setSyncCursor(db,resource,workspaceId,value){
 const tx=db.transaction('vaultState','readwrite'),done=transactionDone(tx);tx.objectStore('vaultState').put({key:'cursor:'+resource+':'+workspaceId,kind:'setting',value,rev:1,updatedMs:now()});await done;
}
export async function applyRemoteRecord(db,resource,remote){
 const storeName=resource==='library'?'library':resource==='moves'?'moves':'positions';
 if(!['library','moves','positions'].includes(resource))throw new Error('SYNC_RESOURCE_INVALID');
 const tx=db.transaction([storeName,'revisions','vaultState'],'readwrite'),done=transactionDone(tx),store=tx.objectStore(storeName),req=store.get(remote.id);
 const local=await requestResult(req),decision=resolveRecordConflict(local,remote);
 if(decision.winner==='remote'){
  if(remote.deleted)store.delete(remote.id);else store.put(remote);
  writeRevision(tx,resource,remote.id,remote.deleted?'delete':'upsert',remote);
 }
 await done;return decision;
}

export async function getSetting(db,key){
 const tx=db.transaction('vaultState','readonly'),done=transactionDone(tx),record=await requestResult(tx.objectStore('vaultState').get(key));await done;return record?.value;
}
export async function putSetting(db,key,value){
 const tx=db.transaction('vaultState','readwrite'),done=transactionDone(tx),store=tx.objectStore('vaultState'),req=store.get(key);
 const current=await requestResult(req);store.put({key,kind:'setting',value,rev:(current?.rev||0)+1,updatedMs:now()});await done;
}

export async function saveDrillResult(db,result){
 if(!['square','colour','knight'].includes(result.mode))throw new TypeError('Invalid drill mode.');
 const stamp=now(),record={id:uuid(),kind:'drillResult',mode:result.mode,attempts:result.attempts,correct:result.correct,elapsedMs:result.elapsedMs,seed:result.seed,atMs:result.atMs||stamp,rev:1,updatedMs:stamp};
 const tx=db.transaction(['positions','revisions','vaultState'],'readwrite'),done=transactionDone(tx);tx.objectStore('positions').add(record);writeRevision(tx,'positions',record.id,'upsert',record);
 await done;return record;
}

export async function resetVault(db){
 const tx=db.transaction(STORE_NAMES,'readwrite'),done=transactionDone(tx);for(const name of STORE_NAMES)tx.objectStore(name).clear();await done;
}
