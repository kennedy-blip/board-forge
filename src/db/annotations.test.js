import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { openVault,addGameWithPlies,saveAnnotation,readAll } from './repository.js';
let db;
const removeDb=()=>new Promise(resolve=>{const req=indexedDB.deleteDatabase('board-forge');req.onsuccess=resolve;req.onerror=resolve;req.onblocked=resolve;});
beforeEach(async()=>{await removeDb();db=await openVault();});
afterEach(()=>db?.close());
describe('Atomic annotations and optional sync queue',()=>{
 it('persists comments and NAGs with a revision',async()=>{
  const {plies}=await addGameWithPlies(db,{tags:[],plies:[{san:'e4',uci:'e2e4',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'}]});
  const saved=await saveAnnotation(db,plies[0].id,{comment:'Central space',nag:1});
  expect(saved).toMatchObject({comment:'Central space',nag:1,rev:2});
  expect((await readAll(db,'revisions')).map(x=>x.seq).sort((a,b)=>a-b)).toEqual([1,2,3]);
 });
 it('queues each record in the same transaction when sync is enabled',async()=>{
  await addGameWithPlies(db,{tags:[],plies:[{san:'e4',uci:'e2e4',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'}]},{syncEnabled:true});
  const queue=(await readAll(db,'vaultState')).filter(x=>x.kind==='queue');
  expect(queue).toHaveLength(2);
  expect(queue.every(x=>x.attempts===0&&x.record)).toBe(true);
 });
});
