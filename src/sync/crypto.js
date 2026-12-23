const encoder=new TextEncoder(),decoder=new TextDecoder();
function toBase64Url(bytes){
 let binary='';for(let offset=0;offset<bytes.length;offset+=0x8000)binary+=String.fromCharCode(...bytes.subarray(offset,offset+0x8000));
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function fromBase64Url(value){
 const normalized=value.replace(/-/g,'+').replace(/_/g,'/'),padded=normalized+'='.repeat((4-normalized.length%4)%4),binary=atob(padded);
 return Uint8Array.from(binary,char=>char.charCodeAt(0));
}
export function createVaultSalt(){return crypto.getRandomValues(new Uint8Array(16));}
export async function deriveVaultKey(passphrase,salt){
 if(typeof passphrase!=='string'||passphrase.length<1)throw new TypeError('A sync passphrase is required.');
 if(!(salt instanceof Uint8Array)||salt.length!==16)throw new TypeError('Vault salt must contain 16 bytes.');
 const material=await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encryptRecord(record,key,workspaceId,operationId){
 const iv=crypto.getRandomValues(new Uint8Array(12)),aad='board-forge|v1|workspace='+workspaceId+'|op='+operationId+'|kdf=1';
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(aad),tagLength:128},key,encoder.encode(JSON.stringify(record)));
 return {v:1,kdfVersion:1,iv:toBase64Url(iv),aad,ciphertext:toBase64Url(new Uint8Array(ciphertext))};
}
export async function decryptRecord(envelope,key,workspaceId,operationId){
 try{
  if(!envelope||envelope.v!==1||envelope.kdfVersion!==1)throw new Error('version');
  const expected='board-forge|v1|workspace='+workspaceId+'|op='+operationId+'|kdf=1';
  if(envelope.aad!==expected)throw new Error('aad');
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64Url(envelope.iv),additionalData:encoder.encode(expected),tagLength:128},key,fromBase64Url(envelope.ciphertext));
  return JSON.parse(decoder.decode(plain));
 }catch{throw Object.assign(new Error('Sync envelope could not be authenticated or decrypted.'),{code:'SYNC_DECRYPT_FAILED'});}
}
export { toBase64Url,fromBase64Url };
