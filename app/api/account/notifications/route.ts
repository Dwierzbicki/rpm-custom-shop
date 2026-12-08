import {NextResponse} from 'next/server';
import {accountFromRequest,customerSessionToken} from '../../../lib/customer-dashboard';
import {notificationCount,listCustomerNotifications,markCustomerNotifications,validNotificationId} from '../../../lib/customer-notifications';
import {trustedOrigin,boundedAuthBody} from '../../../lib/native-auth-security';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function GET(request:Request){
 try{const user=await accountFromRequest(request);const params=new URL(request.url).searchParams;
 if(params.get('view')==='count')return reply(user?{authenticated:true,unread:await notificationCount(user.id)}:{authenticated:false});
 if(!user)return reply({error:'Zaloguj się.'},401);
 const page=Number(params.get('page')??'1');if(!Number.isInteger(page)||page<1||page>100000)return reply({error:'Niepoprawna strona.'},400);
 return reply(await listCustomerNotifications(user.id,page));
 }catch{return reply({error:'Nie udało się odczytać powiadomień.'},503)}
}
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{const user=await accountFromRequest(request);if(!user)return reply({error:'Zaloguj się.'},401);
 const raw=await boundedAuthBody(request,1024);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);
 let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!validNotificationId(b?.id)||!['read','read_all'].includes(b.action))return reply({error:'Niepoprawna operacja.'},400);
 const changed=await markCustomerNotifications(user.id,b.id,b.action==='read_all',customerSessionToken(request));if(changed===null)return reply({error:'Sesja nieaktywna.'},401);return reply({ok:true});
 }catch{return reply({error:'Nie udało się zapisać powiadomienia.'},503)}
}
