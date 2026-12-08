import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('inventory endpoint derives scope from the request and validates pagination without exposing tokens',async()=>{
 const calls=[];const route=load('app/api/admin/customers/privacy-inventory/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../../lib/customer-privacy-inventory':{customerPrivacyInventory:async(...a)=>{calls.push(a);return a[0]==='9'?null:{documents:[]}}}});
 const get=q=>route.GET(new Request('https://rpmcustom.pl/api/admin/customers/privacy-inventory?'+q));
 for(const q of ['','requestId=invalid','requestId=1&page=0','requestId=1&page=100001'])assert.equal((await get(q)).status,400);
 assert.equal(calls.length,0);const r=await get('requestId=7&customerId=999&page=2');assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls,[['7',2]]);assert.equal((await get('requestId=9')).status,404);
});
test('inventory reads only the stored request owner, and never selects raw charts or credentials',async()=>{
 const calls=[];const db={query:async(sql,args)=>{calls.push({sql,args});assert.doesNotMatch(sql,/password_hash|token_hash|SELECT \*/i);if(sql.includes('FROM rpm_customer_privacy_requests p LEFT JOIN'))return {rowCount:1,rows:[{customerId:'42',id:'7'}]};if(sql.includes('customer_id IS NULL'))return {rows:[{count:3}]};if(sql.includes('LIMIT 26'))return {rows:Array.from({length:26},(_,i)=>({id:String(i)}))};return {rows:[{orders:0}]} }};
 const mod=load('app/lib/customer-privacy-inventory.ts',{'./db':{getDbPool:()=>db},'./customer-dashboard':{ensureDashboard:async()=>{}},'./order-notifications':{ensureOrderNotifications:async()=>{}}});
 const r=await mod.customerPrivacyInventory('7',2);assert.equal(r.documents.length,25);assert.equal(r.hasMore,true);assert.equal(r.unassignedPartnerJobs,3);assert.deepEqual(calls[0].args,['7']);assert.ok(calls.slice(1).some(c=>JSON.stringify(c.args)===JSON.stringify(['42',25])));assert.ok(calls.slice(1).some(c=>JSON.stringify(c.args)===JSON.stringify(['42'])));assert.ok(calls.some(c=>c.sql.includes('AS "emailNotices"')&&c.sql.includes("o.customer->>'accountId'=$1")&&c.sql.includes("IS DISTINCT FROM 'new_admin'")));
});

test('authentication inventory counts only owner records, including expired links and sessions',async()=>{
 const calls=[];const db={query:async(sql,args)=>{calls.push({sql,args});if(sql.includes('FROM rpm_customer_privacy_requests p LEFT JOIN'))return {rowCount:1,rows:[{customerId:'42',id:'7'}]};if(sql.includes('customer_id IS NULL'))return {rows:[{count:0}]};return {rows:[]}}};
 const mod=load('app/lib/customer-privacy-inventory.ts',{'./db':{getDbPool:()=>db},'./customer-dashboard':{ensureDashboard:async()=>{}},'./order-notifications':{ensureOrderNotifications:async()=>{}}});
 await mod.customerPrivacyInventory('7',1);
 const count=calls.find(c=>c.sql.includes('AS "activeSessions"'));assert.ok(count);assert.deepEqual(count.args,['42']);
 for(const boundary of ['>','<=']){
  assert.ok(count.sql.includes('FROM rpm_native_sessions WHERE customer_id=$1::bigint AND expires_at'+boundary+'NOW()'));
  assert.ok(count.sql.includes('FROM rpm_native_auth_links l JOIN rpm_native_customers c ON c.email=l.email WHERE c.id=$1::bigint AND l.expires_at'+boundary+'NOW()'));
 }
 assert.ok(count.sql.includes('FROM rpm_customer_dyno_preferences WHERE customer_id=$1::bigint'));
 assert.doesNotMatch(count.sql,/token_hash|password_hash|SELECT \*/i);
});
