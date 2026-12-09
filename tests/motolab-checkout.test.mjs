import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const membership=load('app/lib/motolab-membership.ts'),commercial=load('app/lib/motolab-commercial.ts',{'./motolab-membership':membership}),model=load('app/lib/motolab-checkout.ts',{'./motolab-commercial':commercial});
const settings={revision:3,price30:4999,price365:29999,codes:[{code:'RPM10',percent:10,scope:30,enabled:true,validThrough:'2027-01-31'}]};
test('MotoLab quote uses persisted prices and exposes only selected discount, not code inventory',()=>{
 const input=model.parseMotoLabCheckout({period:30,code:'rpm10',price:1,customerId:'999'});assert.deepEqual(input,{period:30,code:'RPM10'});
 const q=model.calculateMotoLabQuote(settings,input,new Date('2027-01-31T23:59:59Z'));
 assert.deepEqual(q,{period:30,currency:'PLN',revision:3,baseMinor:4999,discountMinor:500,totalMinor:4499,codeAccepted:true,discountPercent:10,calculatedAt:'2027-01-31T23:59:59.000Z',preview:true});
 assert.equal(model.calculateMotoLabQuote(settings,input,new Date('2027-02-01T00:00:00Z')).totalMinor,4999);
 assert.deepEqual(model.checkoutOffers(settings),[{period:30,grossMinor:4999},{period:365,grossMinor:29999}]);
 for(const x of [{period:1,code:''},{period:'30',code:''},{period:30,code:'<bad>'},{period:30,code:'x'.repeat(33)},null])assert.equal(model.parseMotoLabCheckout(x),null);
});
test('checkout estimate is disabled by default, session scoped, origin checked, rate limited and never creates orders',async()=>{
 const old=process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED;
 let user={id:'42'},allowed=true,reads=0,scopes=[];
 const route=load('app/api/account/motolab/checkout/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)}},'../../../../lib/customer-dashboard':{accountFromRequest:async()=>user},'../../../../lib/motolab-commercial-db':{getMotoLabCommercial:async()=>{reads++;return {...settings,codes:[{...settings.codes[0],validThrough:null}]}}},'../../../../lib/motolab-checkout':model,'../../../../lib/motolab-order-drafts':{motolabDraftsEnabled:()=>false},'../../../../lib/native-auth-security':{trustedOrigin:r=>r.headers.get('origin')==='https://rpmcustom.pl',boundedAuthBody:async(r,n)=>{const s=await r.text();return s.length>n?null:s},tokenHash:id=>'hashed-'+id},'../../../../lib/public-rate-limit':{allowPublicRequest:async(r,scope)=>{scopes.push([r.headers.get('x-forwarded-for'),scope]);return allowed}}});
 const url='https://rpmcustom.pl/api/account/motolab/checkout';
 const get=()=>route.GET(new Request(url+'?customerId=999'));
 const post=(body,origin='https://rpmcustom.pl',type='application/json')=>route.POST(new Request(url,{method:'POST',headers:{origin,'content-type':type},body:JSON.stringify(body)}));
 try{
  delete process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED;assert.equal((await get()).status,404);assert.equal((await post({period:30,code:''})).status,404);assert.equal(reads,0);
  process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED='1';
  user=null;assert.equal((await get()).status,401);assert.equal((await post({period:30,code:''})).status,401);user={id:'42'};
  assert.equal((await post({period:30,code:''},'https://evil.invalid')).status,403);
  assert.equal((await post({},undefined,'application/jsonp')).status,415);
  assert.equal((await post({huge:'x'.repeat(1024)})).status,413);
  assert.equal((await post({period:31,code:''})).status,400);
  allowed=false;assert.equal((await post({period:30,code:''})).status,429);assert.equal(reads,0);
  allowed=true;const prices=await get();assert.equal(prices.headers.get('cache-control'),'private, no-store');assert.deepEqual(await prices.json(),{offers:model.checkoutOffers(settings),currency:'PLN',preview:true,draftPilot:false});
  const result=await post({period:30,code:'rpm10',price:1,customerId:'999'});assert.equal(result.status,200);
  const data=await result.json();assert.equal(data.quote.totalMinor,4499);assert.equal(data.preview,true);assert.ok(!JSON.stringify(data).includes('RPM10'));assert.equal(reads,2);
  assert.deepEqual(scopes,[['hashed-42','motolab-checkout-preview-user'],['hashed-42','motolab-checkout-preview-user']]);
  assert.equal(route.PUT,undefined);
 }finally{if(old===undefined)delete process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED;else process.env.MOTOLAB_CHECKOUT_PREVIEW_ENABLED=old}
});
