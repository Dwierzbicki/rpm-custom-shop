import {NextResponse} from 'next/server';
import {customerSessionToken,accountFromRequest} from '../../../lib/customer-dashboard';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
import {normalizeVehicle,validVehicleId} from '../../../lib/garage-vehicle';
import {mutateVehicle} from '../../../lib/customer-vehicles';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
  const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
  const raw=await boundedAuthBody(request,4096);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
  let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
  if(!b||typeof b!=='object'||Array.isArray(b)||!['create','update','delete'].includes(b.action))return reply({error:'Nieznana operacja.'},400);
  const id=b.action==='create'?null:b.id;
  if(b.action!=='create'&&!validVehicleId(id))return reply({error:'Niepoprawny pojazd.'},400);
  const vehicle=b.action==='delete'?null:normalizeVehicle(b.vehicle);
  if(b.action!=='delete'&&!vehicle)return reply({error:'Sprawdź dane samochodu.'},400);
  const result=await mutateVehicle(user.id,b.action,id,vehicle,customerSessionToken(request));
  if(result==='inactive')return reply({error:'Sesja nieaktywna.'},401);
  if(result==='missing')return reply({error:'Nie znaleziono pojazdu.'},404);
  if(result==='limit')return reply({error:'Osiągnięto limit 20 samochodów.'},409);
  return reply({ok:true});
 }catch{return reply({error:'Nie udało się zapisać pojazdu.'},503)}
}
