import {NextResponse} from 'next/server';
import {customerSessionToken,accountFromRequest,listCustomerSetups} from '../../../lib/customer-dashboard';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {validVehicleId} from '../../../lib/garage-vehicle';
import {normalizeSetup} from '../../../lib/garage-setup';
import {mutateSetup} from '../../../lib/customer-setups';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function GET(request:Request){
 try{const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const vehicleId=new URL(request.url).searchParams.get('vehicleId');if(!validVehicleId(vehicleId))return reply({error:'Niepoprawny pojazd.'},400);
 return reply({setups:await listCustomerSetups(user.id,vehicleId)});
 }catch{return reply({error:'Nie udało się pobrać konfiguracji.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
 const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const raw=await boundedAuthBody(request,8192);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!b||!validVehicleId(b.vehicleId)||!['create','delete'].includes(b.action))return reply({error:'Niepoprawna operacja.'},400);
 const input=b.action==='create'?normalizeSetup(b.setup):null;
 if(b.action==='create'&&!input||b.action==='delete'&&!validVehicleId(b.setupId))return reply({error:'Sprawdź dane konfiguracji.'},400);
 const r=await mutateSetup(user.id,b.vehicleId,b.action,b.action==='delete'?b.setupId:null,input,customerSessionToken(request));
 if(r==='inactive')return reply({error:'Sesja nieaktywna.'},401);
 if(r==='missing')return reply({error:'Nie znaleziono konfiguracji lub samochodu.'},404);
 if(r==='limit')return reply({error:'Limit 10 konfiguracji na samochód.'},409);
 if(r==='parts')return reply({error:'Wybrane części nie są już dostępne w Twoim garażu.'},409);
 return reply({ok:true});
 }catch{return reply({error:'Nie udało się zapisać konfiguracji.'},503)}
}
