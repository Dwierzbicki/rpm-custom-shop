import {NextResponse} from 'next/server';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {validPartnerJobId} from '../../../lib/partner-jobs';
import {normalizeReviewFilters,normalizeReviewTechnical,normalizeReviewPermission} from '../../../lib/dyno-review';
import {getDynoReview,listDynoReviews,submitDynoReview,decideDynoReview,withdrawDynoReview} from '../../../lib/dyno-review-db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{const p=new URL(request.url).searchParams,id=p.get('jobId');
 if(id!==null){if(!validPartnerJobId(id))return reply({error:'Niepoprawne zlecenie.'},400);return reply({review:await getDynoReview(id)})}
 const f=normalizeReviewFilters(p);if(!f)return reply({error:'Niepoprawne filtry.'},400);return reply(await listDynoReviews(f));
 }catch{return reply({error:'Nie udało się pobrać katalogu pomiarów.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
 const raw=await boundedAuthBody(request,8192);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!b||!validPartnerJobId(b.jobId))return reply({error:'Niepoprawne zlecenie.'},400);
 if(b.action==='submit'){
  const technical=normalizeReviewTechnical(b.technical),permission=normalizeReviewPermission(b.permission);
  if(!technical||!permission||b.permissionConfirmed!==true)return reply({error:'Wymagana konfiguracja techniczna i potwierdzenie uprawnienia do wykorzystania danych.'},400);
  return await submitDynoReview(b.jobId,technical,permission)?reply({ok:true}):reply({error:'Zlecenie nie jest zakończone, zostało już zgłoszone lub klient wstrzymał wykorzystanie danych.'},409)
 }
 if(b.action==='decide'){
  if(!['approved','rejected'].includes(b.decision)||b.checked!==true||typeof b.reason!=='string'||!b.reason.trim()||b.reason.length>500||/[\u0000-\u001f\u007f]/.test(b.reason))return reply({error:'Wymagane sprawdzenie źródła i uzasadnienie.'},400);
  const r=await decideDynoReview(b.jobId,b.decision,b.reason.trim());
  return r==='ok'?reply({ok:true}):reply({error:r==='evidence'?'Brak dowodu pomiaru lub rozbieżne punkty CSV.':'Zgłoszenie nie oczekuje już na decyzję.'},409)
 }
 if(b.action==='withdraw'){if(typeof b.reason!=='string'||b.reason.trim().length<5||b.reason.length>500||/[\u0000-\u001f\u007f]/.test(b.reason))return reply({error:'Podaj przyczynę wycofania.'},400);return await withdrawDynoReview(b.jobId,b.reason.trim())?reply({ok:true}):reply({error:'Brak aktywnego zgłoszenia.'},404)}
 return reply({error:'Nieznana operacja.'},400);
 }catch{return reply({error:'Nie udało się zapisać decyzji.'},503)}
}
