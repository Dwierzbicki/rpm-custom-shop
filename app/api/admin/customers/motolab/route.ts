import {NextResponse} from 'next/server';
import {readAdminMotoLabMembership,grantMotoLabMembership} from '../../../../lib/motolab-membership-db';
import {parseMotoLabGrant,validMotoLabId} from '../../../../lib/motolab-membership';
import {boundedAuthBody,trustedOrigin} from '../../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 const ids=new URL(request.url).searchParams.getAll('id');
 if(ids.length!==1||!validMotoLabId(ids[0]))return reply({error:'Niepoprawne konto.'},400);
 try{const data=await readAdminMotoLabMembership(ids[0]);return data?reply(data):reply({error:'Nie znaleziono konta.'},404)}catch{return reply({error:'Nie udało się odczytać dostępu MotoLab.'},503)}
}
export async function PUT(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 const raw=await boundedAuthBody(request,2048);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let body;try{body=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 const grant=parseMotoLabGrant(body);if(!grant)return reply({error:'Niepoprawna operacja lub okres ważności.'},400);
 try{
  const result=await grantMotoLabMembership(grant);
  if(result==='missing')return reply({error:'Nie znaleziono konta.'},404);
  if(result==='blocked')return reply({error:'Konto jest zablokowane.'},409);
  if(result==='conflict')return reply({error:'Dostęp został zmieniony. Odśwież dane przed zapisem.'},409);
  return reply({ok:true});
 }catch{return reply({error:'Nie udało się zapisać dostępu.'},503)}
}
