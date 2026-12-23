export function retryDelay(attempts,{random=Math.random,retryAfterSeconds=null}={}){
 const exponent=Math.min(30,Math.max(0,attempts)),base=Math.min(900000,2000*Math.pow(2,exponent)),jitter=0.5+Math.max(0,Math.min(1,random()))*0.5;
 const computed=Math.min(900000,Math.round(base*jitter));
 if(retryAfterSeconds===null||retryAfterSeconds===undefined)return computed;
 const retry=Math.max(0,Number(retryAfterSeconds)*1000);
 return Math.min(900000,Math.max(computed,retry));
}
