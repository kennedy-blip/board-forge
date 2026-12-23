export function validateRelayOrigin(origin){
 let url;try{url=new URL(origin);}catch{throw Object.assign(new Error('Relay origin must be a valid URL.'),{code:'SYNC_ORIGIN_REJECTED'});}
 const host=url.hostname.replace(/^\[|\]$/g,'');
 const loopback=['localhost','127.0.0.1','::1'].includes(host);
 if(url.username||url.password||url.search||url.hash||url.pathname!=='/'||!(url.protocol==='https:'||(url.protocol==='http:'&&loopback)))throw Object.assign(new Error('Relay origin must use HTTPS; HTTP is allowed only for loopback development.'),{code:'SYNC_ORIGIN_REJECTED'});
 return url.origin;
}
