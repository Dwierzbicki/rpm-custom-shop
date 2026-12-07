import {NextResponse,after} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {applyOrderAction,type WorkflowCustomer} from '../../../lib/order-lifecycle';
import {trustedOrigin,boundedAuthBody} from '../../../lib/native-auth-security';
import {ensureDashboard} from '../../../lib/customer-dashboard';
import {enqueueCustomerNotification} from '../../../lib/customer-notifications';
import {orderNotice} from '../../../lib/order-status-mail';
import {ensureOrderNotifications,enqueueOrderNotice,dispatchOrderNotice} from '../../../lib/order-notifications';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function ensure(){await getDbPool().query("CREATE TABLE IF NOT EXISTS rpm_orders (id BIGSERIAL PRIMARY KEY, customer JSONB NOT NULL, items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");}
export async function GET(request:Request){
 try{await ensure();const id=new URL(request.url).searchParams.get('id');if(id!==null&&!/^[1-9][0-9]{0,17}$/.test(id))return NextResponse.json({error:'Niepoprawny numer zamówienia'},{status:400});const result=await getDbPool().query('SELECT id::text, customer, items, total::float8 AS total, status, created_at FROM rpm_orders'+(id?' WHERE id=$1':' ORDER BY created_at DESC, id DESC LIMIT 500'),id?[id]:[]);return NextResponse.json({orders:result.rows},{headers:{'Cache-Control':'no-store'}})}
 catch{return NextResponse.json({error:'Nie udało się pobrać zamówień'},{status:503})}
}
export async function PATCH(request:Request){
 try{
  if(!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403});
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'Wymagany JSON'},{status:415});
  const raw=await boundedAuthBody(request,16000);if(raw===null)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413});
  let input;try{input=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400})}
  if(!input||typeof input.id!=='string'||!/^[1-9][0-9]{0,17}$/.test(input.id))return NextResponse.json({error:'Niepoprawne dane'},{status:400});
  await ensure();await ensureOrderNotifications();await ensureDashboard();
  const client=await getDbPool().connect();
  try{
   await client.query('BEGIN');
   const result=await client.query<{status:string;customer:WorkflowCustomer;total:number}>('SELECT status,customer,total::float8 AS total FROM rpm_orders WHERE id=$1 FOR UPDATE',[input.id]);
   if(!result.rows[0]){await client.query('ROLLBACK');return NextResponse.json({error:'Nie znaleziono zamówienia'},{status:404})}
   const updated=applyOrderAction(result.rows[0],input,new Date().toISOString());
   if(!updated.ok){await client.query('ROLLBACK');return NextResponse.json({error:updated.error},{status:updated.conflict?409:400})}
   const saved=await client.query('UPDATE rpm_orders SET status=$1,customer=$2::jsonb WHERE id=$3 RETURNING id::text, status, customer, items, total::float8 AS total, created_at',[updated.status,JSON.stringify(updated.customer),input.id]);
   const notice=orderNotice(input.id,updated.customer,result.rows[0].total);
   const notificationId=notice?await enqueueOrderNotice(client,notice,updated.customer.lifecycle!.revision):null;
   const event=updated.customer.lifecycle?.history.at(-1);
   if(event)await enqueueCustomerNotification(client,updated.customer.accountId,input.id,updated.customer.lifecycle!.revision,event.to);
   await client.query('COMMIT');
   if(notificationId)try{after(async()=>{try{await dispatchOrderNotice(notificationId)}catch{console.warn('[order-notification] dispatch failed',{notificationId})}})}catch{console.warn('[order-notification] scheduling failed',{notificationId})}
   return NextResponse.json({order:saved.rows[0],notificationId},{headers:{'Cache-Control':'no-store'}});
  }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
 }catch{return NextResponse.json({error:'Nie udało się zapisać operacji'},{status:500})}
}
