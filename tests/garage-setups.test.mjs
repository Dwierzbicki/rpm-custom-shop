import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports}
const schema=load('../app/lib/garage-setup.ts'),vehicleSchema=load('../app/lib/garage-vehicle.ts'),id='12345678-1234-1234-1234-123456789abc',key='a'.repeat(64),base={title:'V turbo',fields:{engine:'M54B30',turbo:'GTX3076'},boostBar:1.2,partKeys:[key]};
test('setup validation strips untrusted metadata and rejects duplicate or malformed part keys',()=>{
 const normalized=schema.normalizeSetup({...base,customerId:'999',published:true,fields:{...base.fields,email:'hidden'}});
 assert.equal(normalized.fields.engine,'M54B30');assert.equal(normalized.fields.email,undefined);assert.equal(normalized.published,undefined);assert.deepEqual(normalized.partKeys,[key]);
 for(const x of [{title:''},{fields:{engine:''}},{boostBar:11},{compressionRatio:3},{partKeys:[key,key]},{partKeys:['invalid']}])assert.equal(schema.normalizeSetup({...base,...x}),null);
});
test('setup route uses session customer, validates inputs and maps missing ownership',async()=>{
 const calls=[];let user={id:'42'},origin=true,result='ok';
 const route=load('../app/api/account/setups/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/customer-dashboard':{accountFromRequest:async()=>user,customerSessionToken:()=> 'fixture-token',listCustomerSetups:async(...a)=>{calls.push(a);return []}},'../../../lib/native-auth-security':{boundedAuthBody:async r=>r.text(),trustedOrigin:()=>origin},'../../../lib/garage-vehicle':vehicleSchema,'../../../lib/garage-setup':schema,'../../../lib/customer-setups':{mutateSetup:async(...a)=>{calls.push(a);return result}}});
 const post=b=>route.POST(new Request('https://rpmcustom.pl/api/account/setups',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}));
 origin=false;assert.equal((await post({action:'create',vehicleId:id,setup:base})).status,403);origin=true;user=null;assert.equal((await post({action:'create',vehicleId:id,setup:base})).status,401);user={id:'42'};
 assert.equal((await post({action:'update',vehicleId:id,setup:base})).status,400);assert.equal(calls.length,0);
 assert.equal((await post({action:'create',vehicleId:id,customerId:'999',setup:base})).status,200);assert.equal(calls[0][0],'42');
 const get=await route.GET(new Request('https://rpmcustom.pl/api/account/setups?vehicleId='+id+'&customerId=999'));assert.equal(get.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls.at(-1),['42',id]);
 result='missing';assert.equal((await post({action:'delete',vehicleId:id,setupId:id})).status,404);
});
test('setup storage snapshots selected owner parts, never updates old version and denies foreign vehicle',async()=>{
 const calls=[];let owner=true,parts=true;
 const db={query:async(sql,args)=>{calls.push([sql,args]);if(sql.startsWith('SELECT id FROM rpm_native'))return {rowCount:1};if(sql.startsWith('SELECT next_setup'))return {rowCount:owner?1:0,rows:owner?[{next_setup_version:4}]:[]};if(sql.startsWith('SELECT count'))return {rows:[{count:1}]};if(sql.startsWith('SELECT item_key'))return {rows:parts?[{key,sku:'S',name:'Turbo',qty:1,options:{},supplier:false}]:[]};return {rowCount:1}},release(){}};
 const mod=load('../app/lib/customer-setups.ts',{'node:crypto':{randomUUID:()=>id},'./db':{getDbPool:()=>({connect:async()=>db})},'./customer-dashboard':{ensureDashboard:async()=>{},lockCustomerMutation:async(db,id,token)=>{assert.equal(token,'fixture-token');return !!(await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[id])).rowCount}},'./garage-setup':schema});
 owner=false;assert.equal(await mod.mutateSetup('42',id,'create',null,schema.normalizeSetup(base),'fixture-token'),'missing');assert.equal(calls.at(-1)[0],'ROLLBACK');assert.deepEqual(calls[2][1],['42',id]);owner=true;calls.length=0;parts=false;assert.equal(await mod.mutateSetup('42',id,'create',null,schema.normalizeSetup(base),'fixture-token'),'parts');assert.equal(calls.at(-1)[0],'ROLLBACK');parts=true;calls.length=0;
 assert.equal(await mod.mutateSetup('42',id,'create',null,schema.normalizeSetup(base),'fixture-token'),'ok');const insert=calls.find(([s])=>s.startsWith('INSERT INTO rpm_customer_setups'));assert.equal(insert[1][2],4);assert.equal(JSON.parse(insert[1][7])[0].sku,'S');assert.deepEqual(calls.find(([s])=>s.startsWith('SELECT item_key'))[1],['42',[key]]);assert.equal(calls.some(([s])=>s.startsWith('UPDATE rpm_customer_setups')),false);
});
