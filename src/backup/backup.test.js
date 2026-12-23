import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe,it,expect } from 'vitest';
import { openVault,addGameWithPlies,savePosition,putSetting,readAll } from '../db/repository.js';
import { createBackup } from './zip-write.js';
import { previewBackup,applyBackup } from './restore.js';
import { encryptBackupBytes,decryptBackupBytes } from './backup-crypto.js';
import { zipSync,strToU8 } from 'fflate';
async function makeDb(){return openVault(new IDBFactory());}
describe('Portable backup and restore',()=>{
 it('exports checksummed records and restores them atomically',async()=>{
  const source=await makeDb(),target=await makeDb();
  await addGameWithPlies(source,{title:'Backup Study',tags:[{name:'White',value:'A'}],plies:[{san:'e4',uci:'e2e4',fenAfter:'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1'}]});
  await savePosition(source,{name:'Start',fen:'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'});
  await putSetting(source,'theme','eco-glass');
  const exported=await createBackup(source),preview=await previewBackup(exported.bytes);
  expect(preview.counts).toMatchObject({library:1,moves:1,positions:1,settings:2});
  const restored=await applyBackup(target,preview.backup,'replace');
  expect(restored).toMatchObject({mode:'replace',library:1,moves:1,positions:1});
  expect((await readAll(target,'library'))[0].title).toBe('Backup Study');
  expect((await readAll(target,'vaultState')).some(x=>x.key==='theme'&&x.value==='eco-glass')).toBe(true);
  source.close();target.close();
 });
 it('encrypts backup bytes and rejects a wrong passphrase',async()=>{
  const db=await makeDb(),exported=await createBackup(db),encrypted=await encryptBackupBytes(exported.bytes,'backup phrase');
  expect(await decryptBackupBytes(encrypted,'backup phrase')).toEqual(exported.bytes);
  await expect(decryptBackupBytes(encrypted,'incorrect phrase')).rejects.toMatchObject({code:'BACKUP_DECRYPT_FAILED'});
  db.close();
 });
 it('rejects unsafe ZIP entry paths before inflation',async()=>{
  const archive=zipSync({'../escape':strToU8('x'),'library.json':strToU8('[]'),'moves.json':strToU8('[]'),'positions.json':strToU8('[]'),'settings.json':strToU8('[]')});
  await expect(previewBackup(archive)).rejects.toThrow();
 });
});
