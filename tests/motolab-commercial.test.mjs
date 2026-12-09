import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const membership=load('app/lib/motolab-membership.ts'),model=load('app/lib/motolab-commercial.ts',{'./motolab-membership':membership});
const fresh=()=>structuredClone(model.DEFAULT_MOTOLAB_COMMERCIAL);
const coupon={code:'RPM10',percent:10,scope:30,enabled:true,validThrough:'2027-01-31'};
test('MotoLab commercial prices are integer grosze with bounded decimal parsing',()=>{
 assert.deepEqual(fresh(),{revision:0,price30:3999,price365:29999,codes:[]});
 assert.equal(model.parseMotoLabPrice('39,99'),3999);
 assert.equal(model.parseMotoLabPrice('299.99'),29999);
 assert.equal(model.parseMotoLabPrice('1'),100);
 for(const x of ['','0','-1','1e2','39,999','10000.01','NaN','39.9.9'])assert.equal(model.parseMotoLabPrice(x),null,x);
});
test('MotoLab coupon configuration rejects duplicate normalized codes, invalid dates and unsafe values',()=>{
 const s={...fresh(),codes:[{...coupon,code:' rpm10 '}]};
 assert.deepEqual(model.parseMotoLabCommercial(s).codes,[coupon]);
 for(const patch of [{code:'a'},{code:'ß10'},{code:'<script>'},{percent:0},{percent:91},{percent:1.5},{enabled:'true'},{scope:31},{validThrough:'2027-02-29'},{validThrough:'2027-01-31T12:00Z'}])assert.equal(model.parseMotoLabCommercial({...fresh(),codes:[{...coupon,...patch}]}),null,JSON.stringify(patch));
 for(const patch of [{price30:3999.1},{price365:0},{revision:-1},{codes:[coupon,{...coupon,code:'rpm10'}]},{codes:Array.from({length:51},(_,i)=>({...coupon,code:'RPM'+i}))}])assert.equal(model.parseMotoLabCommercial({...fresh(),...patch}),null);
});
test('MotoLab price simulation respects scope, UTC expiry, disabled codes and integer rounding',()=>{
 const s={...fresh(),codes:[coupon]};
 const estimate=(period,code,now='2027-01-31T23:59:59Z')=>model.simulateMotoLabPrice(s,period,code,new Date(now));
 assert.deepEqual(estimate(30,'rpm10'),{baseMinor:3999,totalMinor:3599,discountPercent:10,codeAccepted:true});
 assert.equal(estimate(365,'rpm10').totalMinor,29999);
 assert.equal(estimate(30,'rpm10','2027-02-01T00:00:00Z').codeAccepted,false);
 assert.equal(estimate(30,'').totalMinor,3999);
 s.codes[0]={...coupon,enabled:false};assert.equal(estimate(30,'rpm10').codeAccepted,false);
});
test('MotoLab admin pricing route validates write origin, body and revision',async()=>{
 let saves=0;
 const route=load('app/api/admin/settings/motolab-commercial/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../../lib/motolab-commercial':model,'../../../../lib/motolab-commercial-db':{getMotoLabCommercial:async()=>fresh(),saveMotoLabCommercial:async()=>{saves++;return null}},'../../../../lib/native-auth-security':{trustedOrigin:r=>r.headers.get('origin')==='https://rpmcustom.pl',boundedAuthBody:async(r,n)=>{const s=await r.text();return s.length>n?null:s}}});
 const put=(body,origin='https://rpmcustom.pl',type='application/json')=>route.PUT(new Request('https://rpmcustom.pl/api/admin/settings/motolab-commercial',{method:'PUT',headers:{origin,'content-type':type},body:JSON.stringify(body)}));
 assert.equal((await route.GET()).headers.get('cache-control'),'private, no-store');
 assert.equal((await put({commercial:fresh()},'https://evil.invalid')).status,403);
 assert.equal((await put({},undefined,'application/jsonp')).status,415);
 assert.equal((await put({commercial:{...fresh(),price30:0}})).status,400);
 assert.equal((await put({tooBig:'x'.repeat(17000)})).status,413);
 assert.equal(saves,0);assert.equal((await put({commercial:fresh()})).status,409);assert.equal(saves,1);
});
