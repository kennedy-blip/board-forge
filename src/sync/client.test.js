import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { openVault,addGameWithPlies,readAll,getSyncCursor } from '../db/repository.js';
import { getOrCreateVaultSalt,pushSyncQueue,pullSyncRecords } from './client.js';
import { deriveVaultKey } from './crypto.js';
import { createEnvelope } from './envelope.js';
let db;
const workspace='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',token='relay-token-test-value-0123456789';
const removeDb=()=>new Promise(resolve=>{const req=indexedDB.deleteDatabase('board-forge');req.onsuccess=resolve;req.onerror=resolve;req.onblocked=resolve;});
beforeEach(async()=>{await removeDb();db=await openVault();});
afterEach(()=>db?.close());
describe('Explicit encrypted sync transport',()=>{
 it('pushes only acknowledged envelopes and removes accepted queue entries',async()=>{
  await addGameWithPlies(db,{tags:[],plies:[{san:'e4',uci:'e2e4',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'}]},{syncEnabled:true});
  const salt=await getOrCreateVaultSalt(db),sent=[];
  const fetchImpl=async(url,options)=>{sent.push({url,options});const body=JSON.parse(options.body);return {ok:true,status:200,headers:{get:()=>null},json:async()=>({accepted:body.operations.map(x=>({operationId:x.operationId,status:'stored'})),rejected:[]})};};
  const result=await pushSyncQueue(db,{origin:'https://relay.example',workspaceId:workspace,token,passphrase:'secret sync phrase',salt,fetchImpl});
  expect(result).toMatchObject({accepted:2,remaining:0,rejected:0});
  expect(sent).toHaveLength(2);
  expect(sent[0].options.headers.Authorization).toBe('Bearer '+token);
  expect((await readAll(db,'vaultState')).some(x=>JSON.stringify(x).includes('secret sync phrase'))).toBe(false);
 });
 it('pulls authenticated envelopes and advances resource cursors',async()=>{
  const salt=await getOrCreateVaultSalt(db),key=await deriveVaultKey('secret sync phrase',salt),operationId='22222222-2222-2222-2222-222222222222';
  const record={id:'remote-game-1',kind:'game',title:'Remote Study',tags:[],result:'*',startFen:null,plyCount:0,collectionId:null,source:'import',createdMs:1,rev:1,updatedMs:1};
  const envelope=await createEnvelope(record,key,workspace,operationId);
  const fetchImpl=async(url)=>({ok:true,status:200,json:async()=>url.includes('/library/')?{operations:[{seq:1,operationId,payload:envelope.payload}]}:{operations:[]}});
  const result=await pullSyncRecords(db,{origin:'https://relay.example',workspaceId:workspace,token,passphrase:'secret sync phrase',salt,fetchImpl});
  expect(result.received).toBe(1);
  expect((await readAll(db,'library')).map(x=>x.id)).toEqual(['remote-game-1']);
  expect(await getSyncCursor(db,'library',workspace)).toBe(1);
 });
});
