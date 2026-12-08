import {NextResponse} from 'next/server';
import {customerSessionToken,accountFromRequest,listCustomerDynoRuns} from '../../../lib/customer-dashboard';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {validVehicleId} from '../../../lib/garage-vehicle';
import {normalizeGarageDyno} from '../../../lib/garage-dyno';
import {mutateDynoRun} from '../../../lib/customer-dyno-runs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const setupId=new URL(request.url).searchParams.get('setupId');if(!validVehicleId(setupId))return reply({error:'Niepoprawna konfiguracja.'},400);
 return reply({runs:await listCustomerDynoRuns(user.id,setupId)});
 }catch{return reply({error:'Nie udało się pobrać pomiarów.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
 const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const raw=await boundedAuthBody(request,110000);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!b||!validVehicleId(b.setupId)||!['create','delete'].includes(b.action))return reply({error:'Niepoprawna operacja.'},400);
 const input=b.action==='create'?normalizeGarageDyno(b.run):null;
 if(b.action==='create'&&!input||b.action==='delete'&&!validVehicleId(b.runId))return reply({error:'Sprawdź dane pomiaru, jednostki i format CSV.'},400);
 const r=await mutateDynoRun(user.id,b.setupId,b.action,b.action==='delete'?b.runId:null,input,customerSessionToken(request));
 if(r==='inactive')return reply({error:'Sesja nieaktywna.'},401);
 if(r==='missing')return reply({error:'Nie znaleziono pomiaru lub konfiguracji.'},404);
 if(r==='limit')return reply({error:'Limit 10 pomiarów na konfigurację.'},409);
 return reply({ok:true});
 }catch{return reply({error:'Nie udało się zapisać pomiaru.'},503)}
}
