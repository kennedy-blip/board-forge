import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { openVault,readAll,addGameWithPlies,savePosition,saveLine,resetVault } from './repository.js';
import { STORE_NAMES } from './schema.js';
let db;
const removeDb=()=>new Promise((resolve,reject)=>{const req=indexedDB.deleteDatabase('board-forge');req.onsuccess=resolve;req.onerror=()=>reject(req.error);req.onblocked=resolve;});
beforeEach(async()=>{await removeDb();db=await openVault();});
afterEach(()=>{db?.close();});
describe('Board Forge IndexedDB v1',()=>{
 it('creates exactly five stores and all declared indexes',()=>{
  expect([...db.objectStoreNames].sort()).toEqual([...STORE_NAMES].sort());
  const tx=db.transaction(STORE_NAMES,'readonly');
  expect([...tx.objectStore('library').indexNames].sort()).toEqual(['byCollection','byKind','byResult','byUpdated']);
  expect([...tx.objectStore('moves').indexNames].sort()).toEqual(['byGame','byGamePly']);
  expect([...tx.objectStore('positions').indexNames].sort()).toEqual(['byFenKey','byKind','byUpdated']);
  expect([...tx.objectStore('revisions').indexNames].sort()).toEqual(['byCreated','bySeq']);
  expect([...tx.objectStore('vaultState').indexNames].sort()).toEqual(['byKind','byNextAttempt']);
 });
 it('imports and round-trips the v1 fixture without data loss',async()=>{
  const fixture=JSON.parse(readFileSync(new URL('../../fixtures/db-v1-fixture.json',import.meta.url),'utf8'));
  const tx=db.transaction(STORE_NAMES,'readwrite');
  for(const name of STORE_NAMES)for(const record of fixture[name])tx.objectStore(name).put(record);
  await new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);});
  for(const name of STORE_NAMES)expect(await readAll(db,name)).toEqual(fixture[name]);
 });
 it('writes a game and its plies with unique ordered revisions atomically',async()=>{
  const result=await addGameWithPlies(db,{tags:[{name:'White',value:'A'},{name:'Black',value:'B'}],plies:[{san:'e4',uci:'e2e4',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'}]});
  expect((await readAll(db,'library')).map(x=>x.id)).toEqual([result.game.id]);
  expect((await readAll(db,'moves')).map(x=>x.gameId)).toEqual([result.game.id]);
  expect((await readAll(db,'revisions')).map(x=>x.seq).sort((a,b)=>a-b)).toEqual([1,2]);
 });
 it('rolls back every write after an explicit transaction abort',async()=>{
  const tx=db.transaction(['library','moves'],'readwrite');
  tx.objectStore('library').put({id:'abort-game',kind:'game'});
  tx.objectStore('moves').put({id:'abort-ply',kind:'ply'});
  const aborted=new Promise(resolve=>{tx.onabort=resolve;tx.onerror=resolve;});
  tx.abort();await aborted;
  expect(await readAll(db,'library')).toHaveLength(0);
  expect(await readAll(db,'moves')).toHaveLength(0);
 });
 it('stores structurally valid positions and rejects invalid FEN',async()=>{
  const position=await savePosition(db,{name:'Initial',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'});
  expect(position.kind).toBe('position');
  await expect(savePosition(db,{name:'Invalid',fen:'8/8/8/8/8/8/8/8 w - - 0 1'})).rejects.toMatchObject({code:'FEN_KINGS'});
 });
 it('accepts only legal moves when saving a study line',async()=>{
  const line=await saveLine(db,{name:'King pawn',startFen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',plies:['e2e4','e7e5']});
  expect(line.plies).toEqual(['e2e4','e7e5']);
  await expect(saveLine(db,{name:'Illegal',startFen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',plies:['e2e5']})).rejects.toMatchObject({code:'MOVE_ILLEGAL'});
 });
 
it('resets all five stores in one transaction',async()=>{
 await addGameWithPlies(db,{tags:[],plies:[]});
 await savePosition(db,{name:'Start',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'});
 await resetVault(db);
 for(const name of STORE_NAMES)expect(await readAll(db,name)).toHaveLength(0);
});

});
