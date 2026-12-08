import {createHash} from 'node:crypto';
import type {PoolClient} from 'pg';
import {getDbPool} from './db';
import {orderStatusMail,type OrderNotice} from './order-status-mail';
import type {InitialOrderNotice} from './order-email';
type QueuedNotice=OrderNotice|InitialOrderNotice;
let setup:Promise<unknown>|undefined;
export async function ensureOrderNotifications(){
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_order_notifications(
 id bigserial PRIMARY KEY,order_id bigint NOT NULL,revision integer NOT NULL,payload jsonb NOT NULL,
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','sending','accepted','failed','review','suppressed')),
 attempts integer NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT NOW(),first_attempt_at timestamptz,last_attempt_at timestamptz,accepted_at timestamptz,provider_id text,error_code text,
 UNIQUE(order_id,revision));
 ALTER TABLE rpm_order_notifications ADD COLUMN IF NOT EXISTS delivery_mode text;
 ALTER TABLE rpm_order_notifications ADD COLUMN IF NOT EXISTS request_hash text;
 CREATE INDEX IF NOT EXISTS rpm_order_notifications_order ON rpm_order_notifications(order_id,revision DESC);
 CREATE INDEX IF NOT EXISTS rpm_order_notifications_queue_idx ON rpm_order_notifications(state,created_at DESC,id DESC);
 CREATE INDEX IF NOT EXISTS rpm_order_notifications_recent_idx ON rpm_order_notifications(created_at DESC,id DESC)`);
 try{await setup}catch(e){setup=undefined;throw e}
}
export async function enqueueOrderNotice(client:PoolClient,notice:QueuedNotice,revision:number){
 const r=await client.query<{id:string}>('INSERT INTO rpm_order_notifications(order_id,revision,payload,delivery_mode) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT(order_id,revision) DO NOTHING RETURNING id::text',[notice.orderId,revision,JSON.stringify(notice),process.env.EMAIL_MODE??'mock']);
 return r.rows[0]?.id??null;
}
export async function flagContradictedNotice(id:string){
 await ensureOrderNotifications();
 const r=await getDbPool().query(`UPDATE rpm_order_notifications n SET state='review',error_code='later_reversal' WHERE n.id=$1 AND (n.state IN ('pending','failed') OR n.state='sending' AND n.last_attempt_at<NOW()-interval '2 minutes') AND EXISTS(SELECT 1 FROM rpm_order_notifications later WHERE later.order_id=n.order_id AND later.revision>n.revision AND ((n.payload->>'kind'='new' AND later.revision>0) OR (later.payload->>'kind'='refunded' AND n.payload->>'kind' IN ('paid','confirmed','processing')) OR (later.payload->>'kind'='cancelled' AND n.payload->>'kind' IN ('confirmed','processing','paid','shipped')))) RETURNING n.id`,[id]);return !!r.rowCount;
}
export async function dispatchOrderNotice(id:string){
 await ensureOrderNotifications();const db=getDbPool();
 if(await flagContradictedNotice(id))return;
 // Resend's idempotency window is 24h. Never automatically repeat an ambiguous old attempt.
 await db.query("UPDATE rpm_order_notifications SET state='review',error_code='retry_window_expired' WHERE id=$1 AND state IN ('sending','failed') AND first_attempt_at<NOW()-interval '23 hours' AND last_attempt_at<NOW()-interval '2 minutes'",[id]);
 const mode=process.env.EMAIL_MODE??'mock',key=process.env.RESEND_API_KEY,from=process.env.EMAIL_FROM;
 const testRecipient=process.env.EMAIL_TEST_RECIPIENT;
 await db.query("UPDATE rpm_order_notifications SET state='review',error_code='mode_changed_or_stale' WHERE id=$1 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes') AND (delivery_mode IS DISTINCT FROM $2 OR created_at<NOW()-interval '23 hours')",[id,mode]);
 if(mode==='mock'){await db.query("UPDATE rpm_order_notifications SET state='suppressed',error_code='mock_mode' WHERE id=$1 AND state='pending'",[id]);return}
 if(!key||!from||mode==='production'&&(process.env.EMAIL_PRODUCTION_VERIFIED!=='1'||!/@rpmcustom\.pl(?:>|$)/i.test(from.trim()))||mode==='test'&&(!testRecipient||!/^\S+@\S+\.\S+$/.test(testRecipient))||!['production','test'].includes(mode)){await db.query("UPDATE rpm_order_notifications SET error_code='delivery_not_configured' WHERE id=$1 AND state='pending'",[id]);return;}
 const loaded=await db.query<{payload:QueuedNotice}>("SELECT payload FROM rpm_order_notifications WHERE id=$1 AND delivery_mode=$2 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes')",[id,mode]);
 if(!loaded.rows[0])return;
 const payload=loaded.rows[0].payload;
 if(payload.kind==='new_admin'&&(mode!=='production'||payload.email!==process.env.ORDER_NOTIFY_EMAIL)){await db.query("UPDATE rpm_order_notifications SET state='review',error_code='admin_recipient_changed' WHERE id=$1 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes')",[id]);return}
 const message='message' in payload?payload.message:orderStatusMail(payload);
 const body=JSON.stringify({from,to:[mode==='test'?testRecipient:payload.email],...message,subject:(mode==='test'?'[TEST] ':'')+message.subject});
 const hash=createHash('sha256').update(body).digest('hex');
 await db.query("UPDATE rpm_order_notifications SET state='review',error_code='request_changed' WHERE id=$1 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes') AND request_hash IS NOT NULL AND request_hash<>$2",[id,hash]);
 const claimed=await db.query<{attempts:number}>(`UPDATE rpm_order_notifications SET state='sending',attempts=attempts+1,first_attempt_at=COALESCE(first_attempt_at,NOW()),last_attempt_at=NOW(),error_code=NULL,request_hash=COALESCE(request_hash,$2) WHERE id=$1 AND delivery_mode=$3 AND (state IN ('pending','failed') OR state='sending' AND last_attempt_at<NOW()-interval '2 minutes') AND (request_hash IS NULL OR request_hash=$2) AND (first_attempt_at IS NULL OR first_attempt_at>NOW()-interval '23 hours') AND NOT EXISTS(SELECT 1 FROM rpm_order_notifications later WHERE later.order_id=rpm_order_notifications.order_id AND later.revision>rpm_order_notifications.revision AND ((rpm_order_notifications.payload->>'kind'='new' AND later.revision>0) OR (later.payload->>'kind'='refunded' AND rpm_order_notifications.payload->>'kind' IN ('paid','confirmed','processing')) OR (later.payload->>'kind'='cancelled' AND rpm_order_notifications.payload->>'kind' IN ('confirmed','processing','paid','shipped')))) RETURNING attempts`,[id,hash,mode]);
 const row=claimed.rows[0];if(!row){await flagContradictedNotice(id);return;}
 try{
  const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'rpm-order-notice-'+id},body,signal:AbortSignal.timeout(10000)});
  if(!response.ok){await db.query("UPDATE rpm_order_notifications SET state='failed',error_code=$2 WHERE id=$1 AND attempts=$3 AND state='sending'",[id,'http_'+response.status,row.attempts]);return}
  const result=await response.json().catch(()=>({}));
  await db.query("UPDATE rpm_order_notifications SET state='accepted',accepted_at=NOW(),provider_id=$2 WHERE id=$1 AND attempts=$3 AND state='sending'",[id,typeof result.id==='string'?result.id.slice(0,200):null,row.attempts]);
 }catch{await db.query("UPDATE rpm_order_notifications SET state='failed',error_code='transport_error' WHERE id=$1 AND attempts=$2 AND state='sending'",[id,row.attempts]);}
}
export async function orderNotificationHistory(orderId:string){
 await ensureOrderNotifications();
 const r=await getDbPool().query("SELECT id::text,revision,payload->>'kind' AS kind,state,attempts,created_at,last_attempt_at,accepted_at,error_code FROM rpm_order_notifications WHERE order_id=$1 ORDER BY revision DESC LIMIT 100",[orderId]);return r.rows;
}
