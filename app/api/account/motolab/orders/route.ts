import {NextResponse} from 'next/server';
import {accountFromRequest,customerSessionToken} from '../../../../lib/customer-dashboard';
import {createMotoLabDraft,listMotoLabDrafts} from '../../../../lib/motolab-order-drafts-db';
import {motolabDraftsEnabled,parseMotoLabDraftInput} from '../../../../lib/motolab-order-drafts';
import {validMotoLabId} from '../../../../lib/motolab-membership';
import {boundedAuthBody,trustedOrigin,tokenHash} from '../../../../lib/native-auth-security';
import {allowPublicRequest} from '../../../../lib/public-rate-limit';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 if(!motolabDraftsEnabled())return reply({error:'Pilotaż nieaktywny.'},404);
 try{
  const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
  const cursors=new URL(request.url).searchParams.getAll('before');
  if(cursors.length>1||(cursors.length===1&&!validMotoLabId(cursors[0])))return reply({error:'Niepoprawna strona historii.'},400);
  return reply(await listMotoLabDrafts(user.id,cursors[0]));
 }catch{return reply({error:'Nie udało się odczytać historii.'},503)}
}
export async function POST(request:Request){
 if(!motolabDraftsEnabled())return reply({error:'Pilotaż nieaktywny.'},404);
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
  const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
  const raw=await boundedAuthBody(request,2048);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
  let body;try{body=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
  const input=parseMotoLabDraftInput(body);if(!input)return reply({error:'Niepoprawny szkic.'},400);
  const scope=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(user.id)}});
  if(!await allowPublicRequest(scope,'motolab-order-draft-user',20,300))return reply({error:'Za dużo prób.'},429);
  const result=await createMotoLabDraft(user.id,customerSessionToken(request),input);
  if(result.kind==='session')return reply({error:'Sesja nieaktywna.'},401);
  if(result.kind==='limit')return reply({error:'Osiągnięto limit szkiców pilotażowych.'},409);
  if(result.kind==='conflict')return reply({error:'Klucz został już użyty dla innych danych.'},409);
  if(result.kind==='price'||result.kind==='code')return reply({error:'Cena lub rabat uległy zmianie. Przelicz ponownie.',code:'REQUOTE'},409);
  if(result.kind==='created'||result.kind==='replayed')return reply({draft:result.draft},result.kind==='created'?201:200);
  return reply({error:'Nie udało się utworzyć szkicu.'},503);
 }catch{return reply({error:'Nie udało się utworzyć szkicu.'},503)}
}
