import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports}
const dyno=load('../app/lib/motolab-dyno.ts',{'./storefront-config':{powerRangesFor:()=>[]}}),schema=load('../app/lib/garage-dyno.ts',{'./motolab-dyno':dyno}),vehicle=load('../app/lib/garage-vehicle.ts'),id='12345678-1234-1234-1234-123456789abc';
const base={title:'Test run',basis:'wheel',source:'csv',csv:'rpm,power_ps,torque_nm\n3000,128.14,300\n6000,256.28,300'};
test('CSV derives peaks server-side, keeps measurement basis, strips publication fields',()=>{
 const r=schema.normalizeGarageDyno({...base,powerPs:999,torqueNm:999,published:true,verified:true,customerId:'999'});
 assert.equal(r.powerPs,256.28);assert.equal(r.torqueNm,300);assert.equal(r.powerRpm,6000);assert.equal(r.torqueRpm,3000);assert.equal(r.basis,'wheel');assert.equal(r.inconsistentPoints,0);assert.equal(r.published,undefined);assert.equal(r.verified,undefined);
 for(const x of [{basis:'unknown'},{boostBar:11},{csv:'rpm,power_ps,torque_nm\n3000,0,0\n6000,0,0'},{csv:'rpm,power_ps,torque_nm\n3000,128,300\n2000,100,300'}])assert.equal(schema.normalizeGarageDyno({...base,...x}),null);
 const manual=schema.normalizeGarageDyno({title:'Manual',basis:'crank',source:'declared',powerPs:516,torqueNm:690});assert.equal(manual.measurement,null);assert.equal(manual.powerRpm,null);assert.equal(schema.normalizeGarageDyno({title:'Manual',basis:'crank',source:'declared',powerPs:516,torqueNm:0}),null);
});
test('dyno route uses authenticated owner, rejects cross-origin and invalid runs',async()=>{
 const calls=[];let user={id:'42'},origin=true,result='ok';
 const route=load('../app/api/account/dyno-runs/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/customer-dashboard':{accountFromRequest:async()=>user,customerSessionToken:()=> 'fixture-token',listCustomerDynoRuns:async(...a)=>{calls.push(a);return []}},'../../../lib/native-auth-security':{boundedAuthBody:async r=>r.text(),trustedOrigin:()=>origin},'../../../lib/garage-vehicle':vehicle,'../../../lib/garage-dyno':schema,'../../../lib/customer-dyno-runs':{mutateDynoRun:async(...a)=>{calls.push(a);return result}}});
 const post=b=>route.POST(new Request('https://rpmcustom.pl/api/account/dyno-runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}));
 origin=false;assert.equal((await post({action:'create',setupId:id,run:base})).status,403);origin=true;user=null;assert.equal((await post({action:'create',setupId:id,run:base})).status,401);user={id:'42'};
 assert.equal((await post({action:'create',setupId:id,run:{...base,basis:'unknown'}})).status,400);assert.equal(calls.length,0);
 assert.equal((await post({action:'create',setupId:id,customerId:'999',run:base})).status,200);assert.equal(calls[0][0],'42');assert.equal(calls[0][4].powerPs,256.28);
 const get=await route.GET(new Request('https://rpmcustom.pl/api/account/dyno-runs?setupId='+id+'&customerId=999'));assert.equal(get.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls.at(-1),['42',id]);
 result='missing';assert.equal((await post({action:'delete',setupId:id,runId:id})).status,404);
});
test('dyno storage locks owned setup and refuses foreign setup before write',async()=>{
 const calls=[];let owner=false;
 const db={query:async(sql,args)=>{calls.push([sql,args]);if(sql.startsWith('SELECT id FROM rpm_native'))return {rowCount:1};if(sql.startsWith('SELECT s.id'))return {rowCount:owner?1:0};if(sql.startsWith('SELECT count'))return {rows:[{count:1}]};return {rowCount:1}},release(){}};
 const mod=load('../app/lib/customer-dyno-runs.ts',{'node:crypto':{randomUUID:()=>id},'./db':{getDbPool:()=>({connect:async()=>db})},'./customer-dashboard':{ensureDashboard:async()=>{},lockCustomerMutation:async(db,id,token)=>{assert.equal(token,'fixture-token');return !!(await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[id])).rowCount}},'./garage-dyno':schema});
 assert.equal(await mod.mutateDynoRun('42',id,'create',null,schema.normalizeGarageDyno(base),'fixture-token'),'missing');assert.deepEqual(calls[2][1],['42',id]);assert.equal(calls.at(-1)[0],'ROLLBACK');owner=true;calls.length=0;
 assert.equal(await mod.mutateDynoRun('42',id,'create',null,schema.normalizeGarageDyno(base),'fixture-token'),'ok');const insert=calls.find(([s])=>s.startsWith('INSERT INTO'));assert.equal(insert[1][1],id);assert.equal(JSON.parse(insert[1][2]).powerPs,256.28);
});
