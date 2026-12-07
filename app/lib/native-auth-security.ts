import {randomBytes,createHash,scrypt,timingSafeEqual} from 'node:crypto';
export const SESSION_COOKIE=process.env.NODE_ENV==='production'?'__Host-rpm_native_session':'rpm_native_session';
export const SESSION_SECONDS=7*86400;
export const LINK_MINUTES=30;
export const newToken=()=>randomBytes(32).toString('base64url');
export const validToken=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);
export const tokenHash=(v:string)=>createHash('sha256').update(v).digest('hex');
export function normalizeEmail(v:unknown){if(typeof v!=='string')return null;const e=v.trim().toLowerCase();return e.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e)?e:null}
export const passwordInput=(v:unknown):v is string=>typeof v==='string'&&Buffer.byteLength(v,'utf8')<=1024&&Array.from(v).length<=256;
const common=new Set(['passwordpassword','password123456789','123456789012345','1234567890123456','qwertyuiopasdfgh','adminadminadmin','rpmcustomrpmcustom','haslohaslohaslo','iloveyouiloveyou']);
export function passwordIssue(v:unknown,email:string){
 if(!passwordInput(v)||Array.from(v).length<15)return 'Hasło musi mieć od 15 do 256 znaków (maks. 1024 bajty).';
 const low=v.toLowerCase();
 if(common.has(low)||/^(.)\1+$/u.test(v)||low===email||low===email.split('@')[0])return 'Wybierz mniej przewidywalne hasło.';
 return null;
}
export class HashBusy extends Error{}
const runtime=globalThis as typeof globalThis & {rpmNativeHashes?:number};
const options={N:131072,r:8,p:1,maxmem:160*1024*1024};
async function derive(password:string,salt:Buffer):Promise<Buffer>{
 if((runtime.rpmNativeHashes??0)>=2)throw new HashBusy('Hash capacity');
 runtime.rpmNativeHashes=(runtime.rpmNativeHashes??0)+1;
 try{return await new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,options,(err,key)=>err?reject(err):resolve(key)))}
 finally{runtime.rpmNativeHashes!--}
}
export async function hashPassword(password:string){const salt=randomBytes(16),hash=await derive(password,salt);return 'scrypt-v1:'+salt.toString('hex')+':'+hash.toString('hex')}
const dummy='scrypt-v1:'+ '00'.repeat(16)+':'+ '00'.repeat(64);
export async function verifyPassword(password:string,stored:string|null){
 const valid=typeof stored==='string'&&/^scrypt-v1:[0-9a-f]{32}:[0-9a-f]{128}$/.test(stored);
 const [,salt,hash]=(valid?stored!:dummy).split(':');
 const actual=await derive(password,Buffer.from(salt,'hex'));
 return timingSafeEqual(actual,Buffer.from(hash,'hex'))&&valid;
}
export async function boundedAuthBody(request:Request,max=8192):Promise<string|null>{
 const size=request.headers.get('content-length');if(size!==null&&(!/^\d+$/.test(size)||Number(size)>max))return null;
 if(!request.body)return '';const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let n=0,value='';
 try{while(true){const {done,value:chunk}=await reader.read();if(done)break;n+=chunk.byteLength;if(n>max){await reader.cancel();return null}value+=decoder.decode(chunk,{stream:true})}return value+decoder.decode()}catch{return null}finally{reader.releaseLock()}
}
const productionOrigins=new Set(['https://rpmcustom.pl','https://www.rpmcustom.pl']);
export function trustedOrigin(request:Request){
 const origin=request.headers.get('origin'),site=request.headers.get('sec-fetch-site');
 // Browser fetch metadata is a second check, never a substitute for an allowed origin.
 if(site&&site!=='same-origin')return false;
 const allowed=(value:string)=>{
  try{
   const url=new URL(value);
   if(process.env.NODE_ENV==='production')return productionOrigins.has(url.origin);
   return (url.protocol==='http:'||url.protocol==='https:')&&url.origin===new URL(request.url).origin;
  }catch{return false}
 };
 // Render may rewrite Host; do not use arbitrary forwarded hosts or legacy OAuth APP_URL.
 if(origin&&origin!=='null'){
  try{return new URL(origin).origin===origin&&allowed(origin)}catch{return false}
 }
 // Safari/privacy contexts can omit Origin. Only a browser-confirmed same-origin
 // request with an explicitly trusted Referer can use this fallback.
 const referer=request.headers.get('referer');
 return site==='same-origin'&&!!referer&&allowed(referer);
}
export function sessionCookie(){return {httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/',maxAge:SESSION_SECONDS}}
