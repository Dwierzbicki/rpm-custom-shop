import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
test('isolated PostgreSQL Office: concurrent retry, stale form and deletion',async()=>{
 const url=process.env.DATABASE_URL;if(!url)return;
 const u=new URL(url);assert.equal(u.hostname,'127.0.0.1');assert.equal(u.pathname,'/rpm_test');assert.equal(u.username,'rpm_test');
 const pool=new Pool({connectionString:url,max:4});
 const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
 const auth=load('app/lib/native-auth-security.ts',{'node:crypto':crypto}),idem=load('app/lib/order-idempotency.ts',{'node:crypto':crypto}),production=load('app/lib/office-production.ts');
 let syncs=0;const route=load('app/api/admin/office/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/db':{getDbPool:()=>pool},'../../../lib/native-auth-security':auth,'../../../lib/order-idempotency':idem,'../../../lib/office-production':production,'../../../lib/office-calendar-events':load('app/lib/office-calendar-events.ts',{'node:crypto':crypto}),'../../../lib/office-icloud':{syncOfficeCalendar:async()=>{syncs++;return {status:'disabled',count:0}}}});
 const post=body=>route.POST(new Request('https://rpmcustom.pl/api/admin/office',{method:'POST',headers:{origin:'https://rpmcustom.pl','content-type':'application/json'},body:JSON.stringify(body)}));
 const key=crypto.randomUUID(),payload={action:'quick',requestKey:key,client:{name:'Fixture '+key},data:{title:'Fixture '+key,status:'Nowe zapytanie',price:'3500',deposit:'0'}};
 let id,clientId;
 try{
  // Initialize schema before launching concurrent transactions.
  assert.equal((await route.GET()).status,200);
  const responses=await Promise.all([post(payload),post(payload)]);assert.deepEqual(responses.map(r=>r.status),[200,200]);
  const data=await Promise.all(responses.map(r=>r.json()));id=data[0].id;clientId=data[0].clientId;assert.equal(data[1].id,id);assert.equal(data[1].clientId,clientId);assert.equal(data.filter(x=>x.replayed).length,1);assert.equal(syncs,1);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM rpm_office_clients WHERE data->>'name'=$1",[payload.client.name])).rows[0].n,1);
  assert.equal((await pool.query("SELECT count(*)::int AS n FROM rpm_office_entries WHERE client_id=$1",[clientId])).rows[0].n,1);
  assert.equal((await post({...payload,data:{...payload.data,title:'Changed'}})).status,409);
  const row=async()=>{const r=await route.GET();assert.equal(r.status,200);return (await r.json()).entries.find(x=>x.id===id)};
  const original=await row();assert.match(original.edit_version,/\.\d{6}Z$/);
  const payment=await post({action:'job-action',operation:'payment',id,previous:{deposit:'0.00',status:'Nowe zapytanie'},data:{received:'1000'}});assert.equal(payment.status,200);
  const stale={action:'save',kind:'job',id,clientId,expectedVersion:original.edit_version,data:original.data};
  assert.equal((await post(stale)).status,409);assert.equal((await post({...stale,action:'delete'})).status,409);const current=await row();assert.equal(current.data.deposit,'1000.00');
  const results=await Promise.all([post({...stale,expectedVersion:current.edit_version,data:{...current.data,notes:'First'}}),post({...stale,expectedVersion:current.edit_version,data:{...current.data,notes:'Second'}})]);
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  assert.equal((await post({...stale,action:'delete',expectedVersion:(await row()).edit_version})).status,200);
  const replay=await post(payload);assert.equal(replay.status,200);assert.equal((await replay.json()).id,id);assert.equal(await row(),undefined);
 }finally{await pool.query('DELETE FROM rpm_office_quick_receipts WHERE request_key=$1',[key]);if(id)await pool.query('DELETE FROM rpm_office_entries WHERE id=$1',[id]);if(clientId)await pool.query('DELETE FROM rpm_office_clients WHERE id=$1',[clientId]);await pool.end()}
});
