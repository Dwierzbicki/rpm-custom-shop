import test from 'node:test';
import assert from 'node:assert/strict';
import {Pool} from 'pg';
import ts from 'typescript';
import * as crypto from 'node:crypto';
import {readFileSync} from 'node:fs';
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const exports={};
new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../app/lib/order-notifications.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,n=>n==='node:crypto'?crypto:n==='./db'?{getDbPool:()=>pool}:{orderStatusMail:()=>({subject:'fixture',text:'fixture',html:'fixture'})});
test('order notification outbox is transactional and deduplicated by revision',async()=>{
 const orderId='987654321012345',n={orderId,kind:'paid',language:'pl',email:'fixture@example.invalid',at:new Date().toISOString(),total:25};
 await exports.ensureOrderNotifications();const client=await pool.connect();
 try{await client.query('BEGIN');const id=await exports.enqueueOrderNotice(client,n,1);assert.ok(id);assert.equal(await exports.enqueueOrderNotice(client,n,1),null);await client.query('ROLLBACK');assert.equal((await exports.orderNotificationHistory(orderId)).length,0);
 await client.query('BEGIN');await exports.enqueueOrderNotice(client,n,1);await client.query('COMMIT');const history=await exports.orderNotificationHistory(orderId);assert.equal(history.length,1);assert.equal(history[0].state,'pending');assert.equal(history[0].kind,'paid');assert.ok(!('payload' in history[0]));
 const prev={...process.env},oldFetch=globalThis.fetch;try{
  process.env.EMAIL_MODE='production';process.env.EMAIL_PRODUCTION_VERIFIED='1';process.env.EMAIL_FROM='RPM Custom <fixture@rpmcustom.pl>';process.env.RESEND_API_KEY='fixture-only';
  const id=await exports.enqueueOrderNotice(client,n,2);let calls=0;globalThis.fetch=async(_url,init)=>{calls++;assert.equal(init.headers['Idempotency-Key'],'rpm-order-notice-'+id);return Response.json({id:'fixture-provider-id'})};
  await Promise.all([exports.dispatchOrderNotice(id),exports.dispatchOrderNotice(id)]);assert.equal(calls,1);assert.equal((await exports.orderNotificationHistory(orderId))[0].state,'accepted');
  const pending=await exports.enqueueOrderNotice(client,n,3);globalThis.fetch=async()=>{calls++;throw Error('fixture')};await exports.dispatchOrderNotice(pending);assert.equal((await exports.orderNotificationHistory(orderId))[0].state,'failed');
  process.env.EMAIL_FROM='RPM Custom <changed@rpmcustom.pl>';await exports.dispatchOrderNotice(pending);assert.equal(calls,2);assert.equal((await exports.orderNotificationHistory(orderId))[0].state,'review');
  const changed=await exports.enqueueOrderNotice(client,n,4);process.env.EMAIL_MODE='test';await exports.dispatchOrderNotice(changed);assert.equal((await exports.orderNotificationHistory(orderId))[0].state,'review');assert.equal(calls,2);
  process.env.EMAIL_MODE='production';process.env.EMAIL_FROM='RPM Custom <fixture@rpmcustom.pl>';const stale=await exports.enqueueOrderNotice(client,n,5);const reversal=await exports.enqueueOrderNotice(client,{...n,kind:'refunded'},6);await exports.dispatchOrderNotice(stale);const rows=await exports.orderNotificationHistory(orderId);assert.equal(rows.find(r=>r.id===stale).state,'review');assert.equal(rows.find(r=>r.id===stale).error_code,'later_reversal');assert.equal(calls,2);
  delete process.env.RESEND_API_KEY;await exports.dispatchOrderNotice(reversal);const missing=(await exports.orderNotificationHistory(orderId)).find(r=>r.id===reversal);assert.equal(missing.state,'pending');assert.equal(missing.error_code,'delivery_not_configured');assert.equal(calls,2);
 const newOrderId='987654321012346',snapshot={orderId:newOrderId,kind:'new',email:'fixture@example.invalid',message:{subject:'Original receipt',html:'<p>Original receipt</p>',text:'Original receipt'}};
 try{process.env.RESEND_API_KEY='fixture-only';const initial=await exports.enqueueOrderNotice(client,snapshot,0);assert.equal(await exports.enqueueOrderNotice(client,snapshot,0),null);let initialCalls=0;globalThis.fetch=async(_url,init)=>{initialCalls++;assert.equal(JSON.parse(init.body).subject,'Original receipt');assert.equal(init.headers['Idempotency-Key'],'rpm-order-notice-'+initial);if(initialCalls===1)throw Error('fixture outage');return Response.json({id:'fixture-receipt'})};await exports.dispatchOrderNotice(initial);assert.equal((await exports.orderNotificationHistory(newOrderId))[0].state,'failed');await Promise.all([exports.dispatchOrderNotice(initial),exports.dispatchOrderNotice(initial)]);assert.equal(initialCalls,2);assert.equal((await exports.orderNotificationHistory(newOrderId))[0].state,'accepted');
 const admin=await exports.enqueueOrderNotice(client,{...snapshot,kind:'new_admin',email:'previous@example.invalid'},-1);await exports.dispatchOrderNotice(admin);assert.equal((await exports.orderNotificationHistory(newOrderId)).find(r=>r.id===admin).error_code,'admin_recipient_changed');assert.equal(initialCalls,2);
 }finally{await pool.query('DELETE FROM rpm_order_notifications WHERE order_id=$1',[newOrderId])}
 }finally{globalThis.fetch=oldFetch;for(const k of ['EMAIL_MODE','EMAIL_PRODUCTION_VERIFIED','EMAIL_FROM','RESEND_API_KEY']){if(prev[k]===undefined)delete process.env[k];else process.env[k]=prev[k]}}
 }finally{await client.query('ROLLBACK').catch(()=>{});client.release();await pool.query('DELETE FROM rpm_order_notifications WHERE order_id=$1',[orderId]);await pool.end()}
});
