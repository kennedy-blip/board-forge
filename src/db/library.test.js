import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { openVault,addGameWithPlies,listGames,getGameWithPlies,createCollection,updateGameTags } from './repository.js';
let db;
const removeDb=()=>new Promise(resolve=>{const req=indexedDB.deleteDatabase('board-forge');req.onsuccess=resolve;req.onerror=resolve;req.onblocked=resolve;});
beforeEach(async()=>{await removeDb();db=await openVault();});
afterEach(()=>db?.close());
describe('Local game library',()=>{
 it('lists games separately from collections and loads ordered plies',async()=>{
  const created=await addGameWithPlies(db,{title:'My study',tags:[{name:'White',value:'A'}],plies:[{san:'e4',uci:'e2e4',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'}]});
  await createCollection(db,'Open games');
  expect((await listGames(db)).map(x=>x.id)).toEqual([created.game.id]);
  const opened=await getGameWithPlies(db,created.game.id);
  expect(opened.plies[0].san).toBe('e4');
 });
 it('updates tags with a new revision',async()=>{
  const {game}=await addGameWithPlies(db,{title:'Tagged game',tags:[],plies:[]});
  const updated=await updateGameTags(db,game.id,[{name:'White',value:'Ada'},{name:'Black',value:'Grace'}]);
  expect(updated.tags).toHaveLength(2);
  expect((await listGames(db))[0].rev).toBe(2);
 });
 it('enforces collection name length',async()=>await expect(createCollection(db,'x'.repeat(101))).rejects.toThrow());
});
