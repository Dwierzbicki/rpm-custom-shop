import {NextResponse,after} from 'next/server';
import {orderNotificationHistory,dispatchOrderNotice,ensureOrderNotifications} from '../../../lib/order-notifications';
import {trustedOrigin,boundedAuthBody} from '../../../lib/native-auth-security';
import {getDbPool} from '../../../lib/db';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const valid=(v:unknown):v is string=>typeof v==='string'&&/^[1-9][0-9]{0,17}$/.test(v);
export async function GET(r:Request){
 try{const params=new URL(r.url).searchParams,id=params.get('orderId');if(params.get('view')==='queue'){
 await ensureOrderNotifications();const db=getDbPool(),state=params.get('state')??'attention',page=Number(params.get('page')??'1');if(!['attention','all','pending','sending','failed','review','accepted','suppressed'].includes(state)||!Number.isInteger(page)||page<1||page>100000)return reply({error:'Niepoprawny filtr.'},400);
 const where=state==='all'?'':state==='attention'?" WHERE state IN ('pending','failed','review','sending')":" WHERE state=$1";
 const args=state==='all'||state==='attention'?[]:[state];
 const [list,count,summary]=await Promise.all([db.query("SELECT id::text,order_id::text,revision,payload->>'kind' AS kind,state,attempts,created_at,last_attempt_at,accepted_at,error_code FROM rpm_order_notifications"+where+" ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $"+(args.length+1),[...args,(page-1)*50]),db.query('SELECT count(*)::int AS total FROM rpm_order_notifications'+where,args),db.query('SELECT state,count(*)::int AS total FROM rpm_order_notifications GROUP BY state')]);return reply({notifications:list.rows,total:count.rows[0].total,summary:Object.fromEntries(summary.rows.map(r=>[r.state,r.total]))});}
 if(!valid(id))return reply({error:'Niepoprawne zamówienie.'},400);return reply({notifications:await orderNotificationHistory(id)})}catch{return reply({error:'Nie udało się odczytać wiadomości.'},503)}
}
export async function POST(r:Request){
 if(!trustedOrigin(r))return reply({error:'Niedozwolone pochodzenie.'},403);
 if(r.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return reply({error:'Wymagany JSON.'},415);
 try{const raw=await boundedAuthBody(r,1024);if(raw===null)return reply({error:'Zbyt duże żądanie.'},413);let b;try{b=JSON.parse(raw)}catch{return reply({error:'Niepoprawne dane.'},400)}
 if(!valid(b?.id)||!valid(b?.orderId))return reply({error:'Niepoprawna wiadomość.'},400);
 await ensureOrderNotifications();const result=await getDbPool().query("SELECT id FROM rpm_order_notifications WHERE id=$1 AND order_id=$2 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes')",[b.id,b.orderId]);if(!result.rowCount)return reply({error:'Wiadomość nie wymaga ponowienia.'},409);
 after(async()=>{try{await dispatchOrderNotice(b.id)}catch{console.warn('[order-notification] retry failed',{id:b.id})}});return reply({ok:true},202)
 }catch{return reply({error:'Nie udało się zlecić wysyłki.'},503)}
}
