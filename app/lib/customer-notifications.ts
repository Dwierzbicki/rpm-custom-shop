import type {PoolClient} from 'pg';
import {getDbPool} from './db';
import {ensureDashboard,lockCustomerMutation} from './customer-dashboard';
export const customerNotificationKinds=['new','confirmed','paid','processing','shipped','completed','cancelled','refunded'] as const;
export type CustomerNotificationKind=typeof customerNotificationKinds[number];
export function validNotificationId(v:unknown):v is string{return typeof v==='string'&&/^[1-9][0-9]{0,17}$/.test(v)}
const ownership=" FROM rpm_customer_notifications n JOIN rpm_orders o ON o.id=n.order_id AND o.customer->>'accountId'=n.customer_id::text WHERE n.customer_id=$1";
export async function enqueueCustomerNotification(client:PoolClient,customerId:unknown,orderId:string,revision:number,kind:unknown){
 if(!validNotificationId(customerId)||!validNotificationId(orderId)||!Number.isSafeInteger(revision)||revision<0||!customerNotificationKinds.includes(kind as CustomerNotificationKind))return;
 // Read the persisted account ownership, not a buyer-supplied email or body ID.
 await client.query("INSERT INTO rpm_customer_notifications(customer_id,order_id,revision,kind) SELECT c.id,o.id,$3,$4 FROM rpm_native_customers c JOIN rpm_orders o ON o.customer->>'accountId'=c.id::text WHERE c.id=$1 AND o.id=$2 ON CONFLICT(order_id,revision) DO NOTHING",[customerId,orderId,revision,kind]);
}
export async function notificationCount(id:string){
 await ensureDashboard();const r=await getDbPool().query("SELECT count(*)::int AS count FROM (SELECT n.id"+ownership+" AND n.read_at IS NULL LIMIT 100) q",[id]);return Number(r.rows[0].count);
}
export async function listCustomerNotifications(id:string,page=1){
 await ensureDashboard();const r=await getDbPool().query("SELECT n.id::text,n.order_id::text,n.kind,n.created_at,n.read_at"+ownership+" ORDER BY n.id DESC LIMIT 21 OFFSET $2",[id,(page-1)*20]);
 return {notifications:r.rows.slice(0,20),hasMore:r.rows.length>20,page};
}
export async function markCustomerNotifications(id:string,notificationId:string,all:boolean,token:string|undefined){
 await ensureDashboard();const db=await getDbPool().connect();try{await db.query('BEGIN');if(!await lockCustomerMutation(db,id,token)){await db.query('ROLLBACK');return null}const r=await db.query("UPDATE rpm_customer_notifications n SET read_at=NOW() FROM rpm_orders o WHERE o.id=n.order_id AND o.customer->>'accountId'=n.customer_id::text AND n.customer_id=$1 AND n.read_at IS NULL AND "+(all?'n.id<=$2':'n.id=$2'),[id,notificationId]);await db.query('COMMIT');return r.rowCount??0;}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
