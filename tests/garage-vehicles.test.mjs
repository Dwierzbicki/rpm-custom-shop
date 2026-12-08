import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
function load(path,deps={}){const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports}
const validation=load('../app/lib/garage-vehicle.ts'),id='12345678-1234-1234-1234-123456789abc';
test('vehicle validation strips unrelated data and rejects invalid values',()=>{
 assert.deepEqual(validation.normalizeVehicle({make:' BMW ',model:'E46',engine:'M54B30',year:2003,currentPower:231,targetPower:500,customerId:'999',vin:'ignored'}),{make:'BMW',model:'E46',engine:'M54B30',year:2003,currentPower:231,targetPower:500});
 assert.deepEqual(validation.normalizeVehicle({make:'BMW',model:'E46'}),{make:'BMW',model:'E46',engine:'',year:null,currentPower:null,targetPower:null});
 for(const v of [{make:' '},{model:'x'.repeat(81)},{year:1800},{currentPower:-1},{targetPower:5001},{targetPower:'500'},{engine:'a\n'}])assert.equal(validation.normalizeVehicle({make:'BMW',model:'E46',...v}),null);
 assert.equal(validation.validVehicleId(id),true);assert.equal(validation.validVehicleId('other'),false);
});
test('vehicle API enforces session identity, origin, validation and missing ownership',async()=>{
 const calls=[];let user={id:'42'},origin=true,result='ok';
 const route=load('../app/api/account/vehicles/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/customer-dashboard':{accountFromRequest:async()=>user,customerSessionToken:()=> 'fixture-token'},'../../../lib/native-auth-security':{boundedAuthBody:async r=>r.text(),trustedOrigin:()=>origin},'../../../lib/garage-vehicle':validation,'../../../lib/customer-vehicles':{mutateVehicle:async(...a)=>{calls.push(a);return result}}});
 const post=b=>route.POST(new Request('https://rpmcustom.pl/api/account/vehicles',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}));
 origin=false;assert.equal((await post({action:'delete',id})).status,403);origin=true;user=null;assert.equal((await post({action:'delete',id})).status,401);user={id:'42'};
 assert.equal((await post({action:'update',id:'bad'})).status,400);assert.equal(calls.length,0);
 const r=await post({action:'create',customerId:'999',vehicle:{make:'BMW',model:'E46'}});assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.equal(calls[0][0],'42');assert.equal(calls[0][2],null);
 result='missing';assert.equal((await post({action:'delete',id,customerId:'999'})).status,404);assert.deepEqual(calls.at(-1),['42','delete',id,null,'fixture-token']);
 result='limit';assert.equal((await post({action:'create',vehicle:{make:'BMW',model:'E46'}})).status,409);
});
test('database update and delete constrain both vehicle and authenticated owner',async()=>{
 const queries=[];let exists=false;const db={query:async(sql,args)=>{queries.push([sql,args]);return {rowCount:sql.startsWith('SELECT id')?1:exists?1:0}},release(){}};
 const mod=load('../app/lib/customer-vehicles.ts',{'node:crypto':{randomUUID:()=>id},'./db':{getDbPool:()=>({connect:async()=>db})},'./customer-dashboard':{ensureDashboard:async()=>{},lockCustomerMutation:async(db,id,token)=>{assert.equal(token,'fixture-token');return !!(await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[id])).rowCount}},'./garage-vehicle':validation});
 assert.equal(await mod.mutateVehicle('42','delete',id,null,'fixture-token'),'missing');assert.match(queries[2][0],/WHERE customer_id=\$1 AND id=\$2/);assert.deepEqual(queries[2][1],['42',id]);assert.equal(queries.at(-1)[0],'ROLLBACK');
 exists=true;queries.length=0;assert.equal(await mod.mutateVehicle('42','update',id,validation.normalizeVehicle({make:'BMW',model:'E46'}),'fixture-token'),'ok');assert.match(queries[2][0],/WHERE customer_id=\$1 AND id=\$2/);assert.deepEqual(queries[2][1].slice(0,2),['42',id]);assert.equal(queries.at(-1)[0],'COMMIT');
});
