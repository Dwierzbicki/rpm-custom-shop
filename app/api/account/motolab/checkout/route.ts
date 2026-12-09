import {NextResponse} from 'next/server';
import {accountFromRequest} from '../../../../lib/customer-dashboard';
import {getMotoLabCommercial} from '../../../../lib/motolab-commercial-db';
import {calculateMotoLabQuote,checkoutOffers,parseMotoLabCheckout} from '../../../../lib/motolab-checkout';
import {boundedAuthBody,trustedOrigin,tokenHash} from '../../../../lib/native-auth-security';
import {motolabDraftsEnabled} from '../../../../lib/motolab-order-drafts';
import {allowPublicRequest} from '../../../../lib/public-rate-limit';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const enabled=()=>process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED==='1';
export async function GET(request:Request){
 if(!enabled())return reply({error:'Podgląd zakupu jest nieaktywny.'},404);
 try{
  const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
  const settings=await getMotoLabCommercial();
  return reply({offers:checkoutOffers(settings),currency:'PLN',preview:true,draftPilot:motolabDraftsEnabled()});
 }catch{return reply({error:'Nie udało się odczytać cennika.'},503)}
}
export async function POST(request:Request){
 if(!enabled())return reply({error:'Podgląd zakupu jest nieaktywny.'},404);
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{
  const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
  const raw=await boundedAuthBody(request,1024);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
  let body;try{body=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
  const input=parseMotoLabCheckout(body);if(!input)return reply({error:'Sprawdź okres i format kodu rabatowego.'},400);
  const scope=new Request('https://rpmcustom.pl',{headers:{'x-forwarded-for':tokenHash(user.id)}});
  if(!await allowPublicRequest(scope,'motolab-checkout-preview-user',30,300))return reply({error:'Za dużo prób. Spróbuj później.'},429);
  const settings=await getMotoLabCommercial();
  return reply({offers:checkoutOffers(settings),quote:calculateMotoLabQuote(settings,input),preview:true});
 }catch{return reply({error:'Nie udało się przeliczyć ceny.'},503)}
}
