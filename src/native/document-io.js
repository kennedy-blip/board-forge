import { Capacitor,registerPlugin } from '@capacitor/core';
const DocumentIO=registerPlugin('DocumentIO');
export const isNativeDocumentIO=()=>Capacitor.isNativePlatform();
function decodeBase64(value){const binary=atob(value);return Uint8Array.from(binary,char=>char.charCodeAt(0));}
function encodeBase64(bytes){let binary='';for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(binary);}
export async function pickNativeImport({asText=false,withMetadata=false}={}){
 const picked=await DocumentIO.pickImport();
 try{
  const decoder=new TextDecoder(),parts=[],total=picked.size;
  let text='',offset=0;
  while(offset<total){
   const length=Math.min(256*1024,total-offset),chunk=await DocumentIO.readChunk({id:picked.id,offset,length}),bytes=decodeBase64(chunk.base64||'');
   if(!bytes.length)throw new Error('DOCUMENT_CHUNK_EMPTY');
   if(asText)text+=decoder.decode(bytes,{stream:offset+bytes.length<total});else parts.push(bytes);
   offset+=bytes.length;
  }
  const value=asText?text+decoder.decode():(()=>{const result=new Uint8Array(total);let cursor=0;for(const part of parts){result.set(part,cursor);cursor+=part.length;}return result;})();
  return withMetadata?{data:value,name:picked.name||'import.dat',size:total}:value;
 }finally{await DocumentIO.discardImport({id:picked.id});}
}
export async function saveBlob(blob,filename){
 if(!isNativeDocumentIO()){
  const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();URL.revokeObjectURL(url);return {saved:true,platform:'web'};
 }
 const bytes=new Uint8Array(await blob.arrayBuffer()),created=await DocumentIO.beginExport();
 try{
  for(let offset=0;offset<bytes.length;offset+=256*1024){
   const chunk=bytes.subarray(offset,Math.min(bytes.length,offset+256*1024));
   await DocumentIO.writeExportChunk({id:created.id,offset,base64:encodeBase64(chunk)});
  }
  return await DocumentIO.saveExport({id:created.id,filename,mimeType:blob.type||'application/octet-stream'});
 }finally{await DocumentIO.discardExport({id:created.id});}
}
