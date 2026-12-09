import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const model=load('app/lib/motolab-membership.ts');
const valid={customerId:'42',plan:'pro',days:30,expectedVersion:null};
test('MotoLab grants validate plans, bounded duration and exact version identifiers',()=>{
 assert.deepEqual(model.parseMotoLabGrant({...valid,price:999}),valid);
 assert.deepEqual(model.parseMotoLabGrant({...valid,plan:'free',days:0}),{...valid,plan:'free',days:0});
 for(const patch of [{plan:'beta'},{days:0},{days:367},{days:1.5},{days:'30'},{plan:'free'},{customerId:'0'},{customerId:'9223372036854775808'},{customerId:'42\n'},{expectedVersion:'0'},{expectedVersion:undefined},{expectedVersion:1}])assert.equal(model.parseMotoLabGrant({...valid,...patch}),null,JSON.stringify(patch));
 const now=Date.parse('2026-12-10T00:00:00Z');
 assert.equal(model.effectiveMotoLabPlan('pro','2026-12-10T00:00:01Z',now),'pro');
 assert.equal(model.effectiveMotoLabPlan('business','2026-12-10T00:00:00Z',now),'free');
 assert.equal(model.effectiveMotoLabPlan('pro',null,now),'free');
});
test('admin grants require trusted origin, JSON, valid input and distinguish conflicts',async()=>{
 const calls=[];let result='saved';
 const route=load('app/api/admin/customers/motolab/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../../lib/motolab-membership':model,'../../../../lib/motolab-membership-db':{readAdminMotoLabMembership:async id=>({id}),grantMotoLabMembership:async value=>{calls.push(value);return result}},'../../../../lib/native-auth-security':{trustedOrigin:r=>r.headers.get('origin')==='https://rpmcustom.pl',boundedAuthBody:async(r,n)=>{const s=await r.text();return s.length>n?null:s}}});
 const put=(body,origin='https://rpmcustom.pl',type='application/json')=>route.PUT(new Request('https://rpmcustom.pl/api/admin/customers/motolab',{method:'PUT',headers:{origin,'content-type':type},body:JSON.stringify(body)}));
 assert.equal((await put(valid,'https://evil.invalid')).status,403);
 assert.equal((await put(valid,undefined,'application/jsonp')).status,415);
 assert.equal((await put({plan:'pro'})).status,400);
 assert.equal((await put({huge:'x'.repeat(2048)})).status,413);
 assert.equal(calls.length,0);
 assert.equal((await put(valid)).status,200);assert.deepEqual(calls,[valid]);
 for(const [state,status] of [['missing',404],['conflict',409],['blocked',409]]){result=state;assert.equal((await put(valid)).status,status)}
 assert.equal((await route.GET(new Request('https://rpmcustom.pl/api/admin/customers/motolab?id=42&id=43'))).status,400);
});
test('customer membership route reads only session owner and exposes no grant audit IDs',async()=>{
 let user={id:'42',email:'fixture@example.invalid',display_name:'Fixture'},calls=[];
 const route=load('app/api/account/motolab/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../lib/customer-dashboard':{accountFromRequest:async()=>user},'../../../lib/motolab-membership-db':{readMotoLabMembership:async id=>{calls.push(id);return {plan:'pro',effectivePlan:'pro',expiresAt:'2027-01-01T00:00:00Z',expired:false,version:'999',changedAt:'secret-audit'}}}});
 const req=new Request('https://rpmcustom.pl/api/account/motolab?customerId=43');
 const r=await route.GET(req);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(calls,['42']);assert.deepEqual(await r.json(),{user:{email:user.email,display_name:user.display_name},membership:{plan:'pro',effectivePlan:'pro',expiresAt:'2027-01-01T00:00:00Z',expired:false},mode:'beta'});
 user=null;assert.equal((await route.GET(req)).status,401);assert.equal(calls.length,1);assert.equal(route.POST,undefined);assert.equal(route.PUT,undefined);
});
