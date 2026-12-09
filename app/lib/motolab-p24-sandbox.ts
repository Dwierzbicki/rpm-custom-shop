import {createHash,timingSafeEqual} from 'node:crypto';

// Sandbox-only adapter. No live host, route, order or grant mutation.
const host='https://sandbox.przelewy24.pl';
export type P24SandboxConfig={merchantId:number;posId:number;apiKey:string;crc:string};
export type P24SandboxPayment={sessionId:string;amount:number;currency:'PLN'};
type Registration=P24SandboxPayment&{email:string;period:30|365;language:'pl'|'en'};
export type P24Notification=P24SandboxPayment&{merchantId:number;posId:number;originAmount:number;orderId:number;methodId:number;statement:string;sign:string};
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const session=(v:unknown):v is string=>typeof v==='string'&&v.length>=8&&v.length<=100&&/^[A-Za-z0-9_-]+$/.test(v)&&v===v.trim();
const amount=(v:unknown):v is number=>positive(v)&&v<=1000000;
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const digest=(fields:Record<string,string|number>)=>createHash('sha384').update(JSON.stringify(fields),'utf8').digest('hex');
function exactSign(expected:string,supplied:string){
 return /^[a-fA-F0-9]{96}$/.test(supplied)&&supplied.length===96&&timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(supplied,'hex'));
}
function validConfig(c:P24SandboxConfig){
 return positive(c.merchantId)&&positive(c.posId)&&typeof c.apiKey==='string'&&c.apiKey.length>0&&c.apiKey.length<=512&&typeof c.crc==='string'&&c.crc.length>0&&c.crc.length<=512;
}
function validPayment(p:P24SandboxPayment){return session(p.sessionId)&&amount(p.amount)&&p.currency==='PLN'}
export function buildP24Registration(c:P24SandboxConfig,p:Registration){
 if(!validConfig(c)||!validPayment(p)||(p.period!==30&&p.period!==365)||(p.language!=='pl'&&p.language!=='en')||typeof p.email!=='string'||p.email.length>50||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(p.email))throw Error('Invalid P24 sandbox registration');
 const {sessionId,amount,currency}=p,{merchantId,posId,crc}=c;
 return {merchantId,posId,sessionId,amount,currency,description:'MotoLab Access sandbox – '+p.period+' days',email:p.email,country:'PL',language:p.language,
  urlReturn:'https://rpmcustom.pl/motolab/access',urlStatus:'https://rpmcustom.pl/api/payments/p24-sandbox/notification',timeLimit:30,channel:8195,
  sign:digest({sessionId,merchantId,amount,currency,crc})};
}
export function parseP24Notification(value:unknown):P24Notification|null{
 if(!record(value))return null;
 const {merchantId,posId,sessionId,amount:paid,originAmount,currency,orderId,methodId,statement,sign}=value;
 if(!positive(merchantId)||!positive(posId)||!session(sessionId)||!amount(paid)||!amount(originAmount)||currency!=='PLN'||!positive(orderId)||!positive(methodId)||typeof statement!=='string'||statement.length>1024||typeof sign!=='string'||sign.length!==96||!/^[a-fA-F0-9]{96}$/.test(sign))return null;
 return {merchantId,posId,sessionId,amount:paid,originAmount,currency,orderId,methodId,statement,sign};
}
export function authenticateP24Notification(c:P24SandboxConfig,expected:P24SandboxPayment,value:unknown):P24Notification|null{
 const n=parseP24Notification(value);
 if(!n||!validConfig(c)||!validPayment(expected)||n.merchantId!==c.merchantId||n.posId!==c.posId||n.sessionId!==expected.sessionId||n.currency!==expected.currency||n.amount!==expected.amount||n.originAmount!==expected.amount)return null;
 const {merchantId,posId,sessionId,amount,originAmount,currency,orderId,methodId,statement}=n;
 return exactSign(digest({merchantId,posId,sessionId,amount,originAmount,currency,orderId,methodId,statement,crc:c.crc}),n.sign)?n:null;
}
export function buildP24Verification(c:P24SandboxConfig,expected:P24SandboxPayment,notification:unknown){
 const n=authenticateP24Notification(c,expected,notification);if(!n)throw Error('P24 notification mismatch');
 const {sessionId,amount,currency,orderId}=n;
 return {merchantId:c.merchantId,posId:c.posId,sessionId,amount,currency,orderId,sign:digest({sessionId,orderId,amount,currency,crc:c.crc})};
}
async function request(c:P24SandboxConfig,path:'/api/v1/transaction/register'|'/api/v1/transaction/verify',method:'POST'|'PUT',body:unknown,transport:typeof fetch){
 // Fixed sandbox destination, no redirects and no retry of ambiguous network outcomes.
 const r=await transport(host+path,{method,headers:{Authorization:'Basic '+Buffer.from(c.posId+':'+c.apiKey).toString('base64'),'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error('P24 sandbox request rejected');
 const reader=r.body?.getReader();if(!reader)throw Error('P24 sandbox empty response');
 let size=0,text='';const decoder=new TextDecoder('utf-8',{fatal:true});
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();throw Error('P24 sandbox response too large')}text+=decoder.decode(value,{stream:true})}text+=decoder.decode()}finally{reader.releaseLock()}
 const data:unknown=JSON.parse(text);
 if(!record(data)||data.responseCode!==0||!record(data.data))throw Error('P24 sandbox operation rejected');
 return data.data;
}
export async function registerP24Sandbox(c:P24SandboxConfig,p:Registration,transport:typeof fetch=fetch){
 const data=await request(c,'/api/v1/transaction/register','POST',buildP24Registration(c,p),transport);
 const token=data.token;
 if(typeof token!=='string'||token.length<8||token.length>256||!/^[A-Za-z0-9_-]+$/.test(token)||token!==token.trim())throw Error('P24 sandbox invalid token');
 return {token,redirectUrl:host+'/trnRequest/'+encodeURIComponent(token),environment:'sandbox' as const};
}
export async function verifyP24Sandbox(c:P24SandboxConfig,expected:P24SandboxPayment,notification:unknown,transport:typeof fetch=fetch){
 const body=buildP24Verification(c,expected,notification);
 const data=await request(c,'/api/v1/transaction/verify','PUT',body,transport);
 if(data.status!=='success')throw Error('P24 sandbox verification unsuccessful');
 // Verification is a sandbox observation only. It never grants paid access.
 return {environment:'sandbox' as const,sessionId:body.sessionId,orderId:body.orderId,amount:body.amount,currency:body.currency,verified:true as const};
}
