import {NextResponse} from 'next/server';
import {listCustomerNotifications,validNotificationId} from '../../../lib/customer-notifications';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}});
export async function GET(request:Request){
 try{const p=new URL(request.url).searchParams,id=p.get('customerId'),page=Number(p.get('page')??'1');if(!validNotificationId(id)||!Number.isInteger(page)||page<1||page>100000)return reply({error:'Niepoprawne konto lub strona.'},400);return reply(await listCustomerNotifications(id,page))}catch{return reply({error:'Nie udało się odczytać powiadomień.'},503)}
}
