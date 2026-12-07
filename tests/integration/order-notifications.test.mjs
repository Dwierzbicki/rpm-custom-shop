import test from 'node:test';
import assert from 'node:assert/strict';
import {Pool} from 'pg';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const exports={};
new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../app/lib/order-notifications.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,n=>n==='./db'?{getDbPool:()=>pool}:{orderStatusMail:()=>({subject:'fixture',text:'fixture',html:'fixture'})});
test('order notification outbox is transactional and deduplicated by revision',async()=>{
 const orderId='987654321012345',n={orderId,kind:'paid',language:'pl',email:'fixture@example.invalid',at:new Date().toISOString(),total:25};
 await exports.ensureOrderNotifications();const client=await pool.connect();
 try{await client.query('BEGIN');const id=await exports.enqueueOrderNotice(client,n,1);assert.ok(id);assert.equal(await exports.enqueueOrderNotice(client,n,1),null);await client.query('ROLLBACK');assert.equal((await exports.orderNotificationHistory(orderId)).length,0);
 await client.query('BEGIN');await exports.enqueueOrderNotice(client,n,1);await client.query('COMMIT');const history=await exports.orderNotificationHistory(orderId);assert.equal(history.length,1);assert.equal(history[0].state,'pending');assert.equal(history[0].kind,'paid');assert.ok(!('payload' in history[0]));
 }finally{await client.query('ROLLBACK').catch(()=>{});client.release();await pool.query('DELETE FROM rpm_order_notifications WHERE order_id=$1',[orderId]);await pool.end()}
});
