import { encryptRecord,decryptRecord } from './crypto.js';
export async function createEnvelope(record,key,workspaceId,operationId=crypto.randomUUID()){
 const encrypted=await encryptRecord(record,key,workspaceId,operationId);
 return {operationId,payload:JSON.stringify(encrypted)};
}
export async function openEnvelope(payload,key,workspaceId,operationId){
 let envelope;try{envelope=JSON.parse(payload);}catch{throw Object.assign(new Error('Malformed encrypted envelope.'),{code:'SYNC_DECRYPT_FAILED'});}
 return decryptRecord(envelope,key,workspaceId,operationId);
}
