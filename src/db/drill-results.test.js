import 'fake-indexeddb/auto';
import { beforeEach,afterEach,describe,it,expect } from 'vitest';
import { openVault,saveDrillResult,readAll } from './repository.js';
let db;
const removeDb=()=>new Promise(resolve=>{const req=indexedDB.deleteDatabase('board-forge');req.onsuccess=resolve;req.onerror=resolve;req.onblocked=resolve;});
beforeEach(async()=>{await removeDb();db=await openVault();});
afterEach(()=>db?.close());
describe('Square Vision result persistence',()=>{
 it('stores real session counts and elapsed time without sync queue entries',async()=>{
  const result=await saveDrillResult(db,{mode:'knight',attempts:10,correct:8,elapsedMs:4120,seed:123,atMs:500});
  expect(result).toMatchObject({kind:'drillResult',mode:'knight',attempts:10,correct:8,elapsedMs:4120,seed:123});
  expect((await readAll(db,'positions'))).toHaveLength(1);
  expect((await readAll(db,'vaultState')).filter(x=>x.kind==='queue')).toHaveLength(0);
 });
});
