import { describe,it,expect } from 'vitest';
import { createVaultSalt,deriveVaultKey } from './crypto.js';
import { createEnvelope,openEnvelope } from './envelope.js';
import { retryDelay } from './backoff.js';
import { validateRelayOrigin } from './url-policy.js';
import { resolveRecordConflict } from './conflicts.js';
const workspace='aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',operation='11111111-1111-1111-1111-111111111111';
describe('Opt-in encrypted sync primitives',()=>{
 it('encrypts and authenticates a record with the versioned AAD',async()=>{
  const salt=createVaultSalt(),key=await deriveVaultKey('a private test passphrase',salt),record={id:'g1',kind:'game',rev:1};
  const envelope=await createEnvelope(record,key,workspace,operation);
  expect(envelope.payload).not.toContain('a private test passphrase');
  expect(await openEnvelope(envelope.payload,key,workspace,operation)).toEqual(record);
 });
 it('rejects wrong passphrases and tampered ciphertext or AAD',async()=>{
  const salt=createVaultSalt(),key=await deriveVaultKey('correct passphrase',salt),wrong=await deriveVaultKey('wrong passphrase',salt);
  const envelope=await createEnvelope({id:'secret'},key,workspace,operation);
  await expect(openEnvelope(envelope.payload,wrong,workspace,operation)).rejects.toMatchObject({code:'SYNC_DECRYPT_FAILED'});
  const tampered=JSON.parse(envelope.payload);tampered.ciphertext=(tampered.ciphertext[0]==='A'?'B':'A')+tampered.ciphertext.slice(1);
  await expect(openEnvelope(JSON.stringify(tampered),key,workspace,operation)).rejects.toMatchObject({code:'SYNC_DECRYPT_FAILED'});
  const badAad=JSON.parse(envelope.payload);badAad.aad+='-tampered';
  await expect(openEnvelope(JSON.stringify(badAad),key,workspace,operation)).rejects.toMatchObject({code:'SYNC_DECRYPT_FAILED'});
 });
 it('validates HTTPS origins and loopback-only HTTP',()=>{
  expect(validateRelayOrigin('https://relay.example')).toBe('https://relay.example');
  expect(validateRelayOrigin('http://localhost:8080')).toBe('http://localhost:8080');
  expect(validateRelayOrigin('http://127.0.0.1:8080')).toBe('http://127.0.0.1:8080');
  expect(()=>validateRelayOrigin('http://relay.example')).toThrowError(expect.objectContaining({code:'SYNC_ORIGIN_REJECTED'}));
  expect(()=>validateRelayOrigin('https://relay.example/path')).toThrowError(expect.objectContaining({code:'SYNC_ORIGIN_REJECTED'}));
 });
 it('computes bounded exponential backoff with Retry-After',()=>{
  expect(retryDelay(0,{random:()=>0})).toBe(1000);
  expect(retryDelay(0,{random:()=>1})).toBe(2000);
  expect(retryDelay(2,{random:()=>1,retryAfterSeconds:60})).toBe(60000);
  expect(retryDelay(30,{random:()=>1})).toBe(900000);
 });
 it('keeps local records when revisions tie',()=>{
  expect(resolveRecordConflict({id:'a',rev:3},{id:'b',rev:3})).toMatchObject({winner:'local',record:{id:'a'},conflict:true});
  expect(resolveRecordConflict({id:'a',rev:1},{id:'b',rev:2})).toMatchObject({winner:'remote',record:{id:'b'},conflict:true});
 });
});
