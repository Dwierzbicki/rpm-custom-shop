import {allowPublicRequest} from '../../lib/public-rate-limit';
import {lookupGus} from '../../lib/gus-regon';
import {validNip,normalizeNip} from '../../company-utils.mjs';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export const dynamic='force-dynamic';
type Company={name:string;address:string;statusVat:string;source:string;regon?:string};
const cache=new Map<string,{expires:number;company:Company}>();
const MAX_CACHE=500,MAX_ACTIVE=3;
let active=0;
const reply=(body:unknown,status=200,retryAfter?:number)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store',...(retryAfter?{'Retry-After':String(retryAfter)}:{})}});
export async function GET(request:Request){
 const url=new URL(request.url);const values=url.searchParams.getAll('nip');
 if(values.length!==1||values[0].length>40)return reply({error:'Podaj poprawny 10-cyfrowy NIP.'},400);
 const nip=normalizeNip(values[0]);
 if(!validNip(nip))return reply({error:'Podaj poprawny 10-cyfrowy NIP.'},400);
 const saved=cache.get(nip);if(saved&&saved.expires>Date.now())return reply(saved.company);
 if(saved)cache.delete(nip);
 // Cap the whole uncached path, including rate-limit DB calls. Do not queue
 // unbounded requests or consume upstream capacity when the limiter is down.
 if(active>=MAX_ACTIVE)return reply({error:'Wyszukiwanie firm chwilowo obciążone. Spróbuj ponownie.'},503,5);
 active++;
 try{
  try{if(!await allowPublicRequest(request,'company-lookup',10,3600))return reply({error:'Zbyt wiele zapytań. Spróbuj później.'},429,3600)}
  catch{return reply({error:'Wyszukiwanie firm chwilowo niedostępne. Wpisz dane ręcznie.'},503,5)}
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),7000);
 let vat:Company|null=null;
 try{
  const response=await fetch('https://wl-api.mf.gov.pl/api/search/nip/'+nip+'?date='+date,{signal:controller.signal,headers:{Accept:'application/json'},cache:'no-store'});
  if(response.ok){
   const data=await response.json();const subject=data?.result?.subject;
   if(subject&&typeof subject.name==='string'&&subject.name.trim())vat={name:subject.name.trim().slice(0,160),address:String(subject.residenceAddress||subject.workingAddress||'').slice(0,240),statusVat:String(subject.statusVat||''),source:'VAT'};
  }
 }catch{}finally{clearTimeout(timeout)}
 let gus=null;
 try{gus=await lookupGus(nip)}catch(error){console.error('GUS lookup failed',error instanceof Error?error.message:'unknown')}
 const company:Company|null=gus?{name:gus.name,address:gus.address||vat?.address||'',statusVat:vat?.statusVat||'',source:vat?'GUS + VAT':'GUS',regon:gus.regon}:vat;
 if(!company)return reply({error:'Nie znaleziono danych firmy w dostępnych rejestrach. Wpisz dane ręcznie.'},404);
 if(cache.size>=MAX_CACHE)cache.delete(cache.keys().next().value!);
 cache.set(nip,{company,expires:Date.now()+3600000});
 return reply(company);
 }finally{active--}
}
