import {NextResponse} from 'next/server';
import {customerSessionToken,accountFromRequest,pauseCustomerDynoUsage} from '../../../lib/customer-dashboard';
import {boundedAuthBody,trustedOrigin} from '../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);const raw=await boundedAuthBody(request,1024);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}if(b?.action!=='pause')return reply({error:'Niepoprawna operacja.'},400);
 return await pauseCustomerDynoUsage(user.id,customerSessionToken(request))?reply({ok:true}):reply({error:'Sesja nieaktywna.'},401);
 }catch{return reply({error:'Nie udało się zapisać ustawienia.'},503)}
}
