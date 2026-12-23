import { createVaultSalt,deriveVaultKey,toBase64Url,fromBase64Url } from '../sync/crypto.js';
const encoder=new TextEncoder(),decoder=new TextDecoder(),AAD='board-forge-backup|v1|kdf=1';
export async function encryptBackupBytes(bytes,passphrase){
 const salt=createVaultSalt(),key=await deriveVaultKey(passphrase,salt),iv=crypto.getRandomValues(new Uint8Array(12));
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(AAD),tagLength:128},key,bytes);
 return encoder.encode(JSON.stringify({v:1,kdfVersion:1,salt:toBase64Url(salt),iv:toBase64Url(iv),aad:AAD,ciphertext:toBase64Url(new Uint8Array(ciphertext))}));
}
export async function decryptBackupBytes(input,passphrase){
 try{
  const envelope=JSON.parse(decoder.decode(input));if(envelope.v!==1||envelope.kdfVersion!==1||envelope.aad!==AAD)throw new Error('envelope');
  const salt=fromBase64Url(envelope.salt),iv=fromBase64Url(envelope.iv),key=await deriveVaultKey(passphrase,salt);
  return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(AAD),tagLength:128},key,fromBase64Url(envelope.ciphertext)));
 }catch{throw Object.assign(new Error('Encrypted backup authentication failed.'),{code:'BACKUP_DECRYPT_FAILED'});}
}
