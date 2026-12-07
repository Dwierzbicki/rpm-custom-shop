import {NextResponse,after} from 'next/server';
import {orderNotificationHistory,dispatchOrderNotice,ensureOrderNotifications} from '../../../lib/order-notifications';
import {trustedOrigin,boundedAuthBody} from '../../../lib/native-auth-security';
import {getDbPool} from '../../../lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const valid=(v:unknown):v is string=>typeof v==='string'&&/^[1-9][0-9]{0,17}$/.test(v);
export async function GET(r:Request){
 try{const id=new URL(r.url).searchParams.get('orderId');if(!valid(id))return reply({error:'Niepoprawne zamówienie.'},400);return reply({notifications:await orderNotificationHistory(id)})}catch{return reply({error:'Nie udało się odczytać wiadomości.'},503)}
}
export async function POST(r:Request){
 if(!trustedOrigin(r))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(!r.headers.get('content-type')?.includes('application/json'))return reply({error:'Wymagany JSON.'},415);
 try{const raw=await boundedAuthBody(r,1024);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!valid(b?.id)||!valid(b?.orderId))return reply({error:'Niepoprawna wiadomość.'},400);
 await ensureOrderNotifications();const result=await getDbPool().query("SELECT id FROM rpm_order_notifications WHERE id=$1 AND order_id=$2 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes')",[b.id,b.orderId]);if(!result.rowCount)return reply({error:'Wiadomość nie wymaga ponowienia.'},409);
 after(async()=>{try{await dispatchOrderNotice(b.id)}catch{console.warn('[order-notification] retry failed',{id:b.id})}});return reply({ok:true},202)
 }catch{return reply({error:'Nie udało się zlecić wysyłki.'},503)}
}
