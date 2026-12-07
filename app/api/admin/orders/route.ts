import {NextResponse,after} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {applyOrderAction,orderStatuses,type OrderStatus,type WorkflowCustomer} from '../../../lib/order-lifecycle';
import {trustedOrigin,boundedAuthBody} from '../../../lib/native-auth-security';
import {ensureDashboard} from '../../../lib/customer-dashboard';
import {enqueueCustomerNotification} from '../../../lib/customer-notifications';
import {orderNotice} from '../../../lib/order-status-mail';
import {ensureOrderNotifications,enqueueOrderNotice,dispatchOrderNotice} from '../../../lib/order-notifications';
export const runtime='nodejs';
export const dynamic='force-dynamic';
let schema:Promise<unknown>|undefined;
async function ensure(){schema??=getDbPool().query("CREATE TABLE IF NOT EXISTS rpm_orders (id BIGSERIAL PRIMARY KEY, customer JSONB NOT NULL, items JSONB NOT NULL, total NUMERIC(12,2) NOT NULL, status TEXT NOT NULL DEFAULT 'new', created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE INDEX IF NOT EXISTS rpm_orders_recent_idx ON rpm_orders(created_at DESC,id DESC); CREATE INDEX IF NOT EXISTS rpm_orders_status_recent_idx ON rpm_orders(status,created_at DESC,id DESC)");try{await schema}catch(e){schema=undefined;throw e}}
const summaryProjection="id::text, COALESCE(customer->>'name','') AS name, CASE WHEN customer->>'language'='en' THEN 'en' ELSE 'pl' END AS language, CASE WHEN customer->'payment'->>'status' IN ('pending','paid','refunded') THEN customer->'payment'->>'status' ELSE 'unknown' END AS payment, total::float8 AS total,status,created_at";
export async function GET(request:Request){
 try{const params=new URL(request.url).searchParams,id=params.get('id');if(id!==null&&!/^[1-9][0-9]{0,17}$/.test(id))return NextResponse.json({error:'Niepoprawny numer zamówienia'},{status:400});
 if(params.get('view')==='summary'){
  const page=Number(params.get('page')??'1'),status=params.get('status')??'all',q=(params.get('q')??'').trim();
  if(!Number.isSafeInteger(page)||page<1||page>100000||q.length>120||status!=='all'&&!orderStatuses.includes(status as OrderStatus))return NextResponse.json({error:'Niepoprawny filtr zamówień'},{status:400});
  await ensure();const args:(string|number)[]=[],where:string[]=[];
  if(id){args.push(id);where.push('id=('SELECT id::text, customer, items, total::float8 AS total, status, created_at FROM rpm_orders'+(id?' WHERE id=$1':' ORDER BY created_at DESC, id DESC LIMIT 500'),id?[id]:[]);return NextResponse.json({orders:result.rows},{headers:{'Cache-Control':'no-store'}})}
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
+args.length)}
  if(status!=='all'){args.push(status);where.push('status=('SELECT id::text, customer, items, total::float8 AS total, status, created_at FROM rpm_orders'+(id?' WHERE id=$1':' ORDER BY created_at DESC, id DESC LIMIT 500'),id?[id]:[]);return NextResponse.json({orders:result.rows},{headers:{'Cache-Control':'no-store'}})}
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
+args.length)}
  if(q){args.push(q.toLowerCase());const n='('SELECT id::text, customer, items, total::float8 AS total, status, created_at FROM rpm_orders'+(id?' WHERE id=$1':' ORDER BY created_at DESC, id DESC LIMIT 500'),id?[id]:[]);return NextResponse.json({orders:result.rows},{headers:{'Cache-Control':'no-store'}})}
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
+args.length;where.push("(strpos(id::text,"+n+")>0 OR strpos(lower(COALESCE(customer->>'name','')),"+n+")>0 OR strpos(lower(COALESCE(customer->>'email','')),"+n+")>0 OR EXISTS(SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(items)='array' THEN items ELSE '[]'::jsonb END) i WHERE strpos(lower(COALESCE(i->>'name','')),"+n+")>0 OR strpos(lower(COALESCE(i->>'sku','')),"+n+")>0))")}
  args.push(id?0:(page-1)*50);const result=await getDbPool().query('SELECT '+summaryProjection+' FROM rpm_orders'+(where.length?' WHERE '+where.join(' AND '):'')+' ORDER BY created_at DESC,id DESC LIMIT 51 OFFSET ('SELECT id::text, customer, items, total::float8 AS total, status, created_at FROM rpm_orders'+(id?' WHERE id=$1':' ORDER BY created_at DESC, id DESC LIMIT 500'),id?[id]:[]);return NextResponse.json({orders:result.rows},{headers:{'Cache-Control':'no-store'}})}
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
+args.length,args);
  return NextResponse.json({orders:result.rows.slice(0,50),page,hasMore:result.rows.length>50},{headers:{'Cache-Control':'private, no-store'}});
 }
 await ensure();const result=await getDbPool().query('SELECT id::text, customer, items, total::float8 AS total, status, created_at FROM rpm_orders'+(id?' WHERE id=$1':' ORDER BY created_at DESC, id DESC LIMIT 500'),id?[id]:[]);return NextResponse.json({orders:result.rows},{headers:{'Cache-Control':'no-store'}})}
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
