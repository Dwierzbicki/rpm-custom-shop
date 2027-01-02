import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const auth=load('app/lib/native-auth-security.ts',{'node:crypto':crypto}),idem=load('app/lib/order-idempotency.ts',{'node:crypto':crypto}),pay=load('app/lib/payment-settings.ts'),shipping=load('app/lib/shipping.ts');
const base={requestConfirmed:true,customer:{name:'Fixture',email:'delivery@example.invalid',address:'Fixture 1',city:'Warsaw',postalCode:'00-001',accountId:'999',payment:{status:'paid'}},shippingMethod:'pickup',paymentMethod:'pay_on_pickup',lines:[{productId:1,qty:2,unitPrice:1}],expected:{unitPrices:[100],shippingCost:0,total:200}};
const key='d7cc09d8-5d29-4ad1-b736-d9990ba01029';
function fixture({account={id:'42',email:'owner@example.invalid'},token='fixture-token',locked=true,duplicate=false,prior=null,price=100,salesAllowed=true}={}){
 const calls=[];let email=0,notices=0,stored=null;
 const item={productId:1,sku:'TEST',name:'Fixture',qty:2,unitPrice:price,options:{}};
 const client={query:async(sql,args)=>{calls.push(['tx',sql,args]);if(sql.startsWith('INSERT INTO rpm_order_requests'))return {rowCount:duplicate?0:1};if(sql.startsWith('SELECT request_hash'))return {rows:[stored]};if(sql.startsWith('INSERT INTO rpm_orders'))return {rows:[{id:'7'}]};if(sql.startsWith('UPDATE rpm_order_requests'))stored={request_hash:calls.find(c=>c[1].startsWith('INSERT INTO rpm_order_requests'))[2][1],response:JSON.parse(args[2])};return {rowCount:1}},release(){}};
 const db={query:async(sql,args)=>{calls.push(['pool',sql,args]);return {rows:sql.startsWith('SELECT request_hash')&&prior?[prior]:[]}},connect:async()=>client};
 const route=load('app/api/orders/route.ts',{
 '../../lib/shop-availability-db':{shopSalesAllowed:async()=>salesAllowed},'../../lib/shop-closed-page':{closedShopApi:()=>Response.json({code:'SHOP_CLOSED'},{status:503})},
 'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)},after:()=>{}},
 '../../lib/customer-dashboard':{accountFromRequest:async()=>account,customerSessionToken:()=>token===null?undefined:token,ensureDashboard:async()=>{},lockCustomerMutation:async(_c,id,t)=>{calls.push(['lock',id,t]);return locked}},
 '../../lib/native-auth-security':{...auth,trustedOrigin:r=>r.headers.get('origin')==='https://rpmcustom.pl'},
 '../../lib/customer-notifications':{enqueueCustomerNotification:async(_c,id,orderId,rev,kind)=>{notices++;calls.push(['notice',id,orderId,rev,kind])}},
 '../../lib/public-rate-limit':{allowPublicRequest:async()=>true},'../../lib/order-email':{initialOrderNotices:order=>[{revision:0,notice:{orderId:order.orderId,kind:'new',email:order.customerEmail}}]},'../../lib/order-notifications':{ensureOrderNotifications:async()=>{},enqueueOrderNotice:async(_c,notice,rev)=>{email++;calls.push(['email-outbox',notice,rev]);return '1'},dispatchOrderNotice:async()=>{throw Error('must not send in unit test')}},'../../lib/payment-settings':pay,'../../lib/shipping':shipping,'../../lib/settings-db':{getPaymentSettings:async()=>pay.DEFAULT_PAYMENT_SETTINGS,getShippingSettings:async()=>shipping.DEFAULT_SHIPPING_SETTINGS},'../../lib/db':{getDbPool:()=>db},'../../lib/catalog-db':{getCatalog:async()=>[]},'../../lib/manual-cart-review':{verifyManualLine:()=>({ok:true,item}),checkoutMatches:(e,i,s,t)=>e?.unitPrices[0]===i[0].unitPrice&&e.shippingCost===s&&e.total===t},'../../lib/order-idempotency':idem});
 const post=(body=base,headers={})=>route.POST(new Request('https://rpmcustom.pl/api/orders',{method:'POST',headers:{origin:'https://rpmcustom.pl','Content-Type':'application/json','Idempotency-Key':key,...headers},body:JSON.stringify(body)}));
 return {post,calls,stats:()=>({email,notices,stored})};
}
test('checkout rejects malformed origin, body overflow and non-JSON before database writes',async()=>{const f=fixture();assert.equal((await f.post(base,{origin:'https://evil.example'})).status,403);assert.equal((await f.post(base,{'Content-Length':'64001'})).status,413);assert.equal((await f.post(base,{'Content-Type':'text/application/json'})).status,415);assert.equal(f.calls.length,0)});
test('expired or changed account cannot silently create a guest order; revoked token fails inside transaction',async()=>{
 for(const opts of [{account:null},{account:{id:'43',email:'another@example.invalid'}},{account:null,token:null}]){
  const f=fixture(opts);const r=await f.post({...base,expectedAccountEmail:'owner@example.invalid'});assert.equal(r.status,401);assert.equal((await r.json()).code,'SESSION_CHANGED');assert.equal(f.calls.length,0)
 }
 const f=fixture({locked:false});assert.equal((await f.post()).status,401);assert.ok(f.calls.some(c=>c[0]==='lock'));assert.ok(!f.calls.some(c=>c[1]?.startsWith?.('INSERT INTO rpm_orders')));assert.equal(f.stats().email,0);
});
test('account ownership and payment come from server, alternate contact allowed, receipt is nonbinding',async()=>{const f=fixture();const r=await f.post({...base,expectedAccountEmail:'owner@example.invalid'});assert.equal(r.status,201);const data=await r.json();assert.equal(data.requestOnly,true);assert.equal(data.payment.status,'pending');assert.equal(data.paymentInstructions,null);const insert=f.calls.find(c=>c[1]?.startsWith?.('INSERT INTO rpm_orders'));const customer=JSON.parse(insert[2][0]);assert.equal(customer.accountId,'42');assert.equal(customer.email,'delivery@example.invalid');assert.equal(customer.payment.status,'pending');assert.ok(Number.isFinite(Date.parse(customer.requestConfirmedAt)));assert.equal(JSON.parse(insert[2][1])[0].unitPrice,100);assert.ok(f.calls.findIndex(c=>c[0]==='lock')<f.calls.indexOf(insert));assert.deepEqual(f.calls.find(c=>c[0]==='notice'),['notice','42','7',0,'new']);assert.equal(f.stats().email,1)});
test('guest checkout remains available, no account association or customer notification; changed price fails',async()=>{const f=fixture({account:null,token:null});const r=await f.post();assert.equal(r.status,201);const insert=f.calls.find(c=>c[1]?.startsWith?.('INSERT INTO rpm_orders'));assert.equal(JSON.parse(insert[2][0]).accountId,undefined);assert.equal(f.stats().notices,0);const changed=fixture({price:110});const result=await changed.post();assert.equal(result.status,409);assert.equal((await result.json()).code,'PRICE_CHANGED');assert.equal(changed.stats().email,0)});

test('existing order receipt also rechecks session under lock before replay',async()=>{const f=fixture({locked:false,prior:{request_hash:'fixture',response:{orderId:'7'}}});const r=await f.post();assert.equal(r.status,401);assert.equal((await r.json()).code,'SESSION_CHANGED');assert.ok(f.calls.some(c=>c[0]==='lock'));assert.ok(!f.calls.some(c=>c[1]?.startsWith?.('INSERT INTO rpm_orders')));assert.equal(f.stats().email,0)});

test('new orders require explicit boolean confirmation; invalid values never insert or notify',async()=>{
 for(const value of [undefined,false,'true',1,null]){const f=fixture();const r=await f.post({...base,requestConfirmed:value});assert.equal(r.status,400);assert.ok(!f.calls.some(c=>c[1]?.startsWith?.('INSERT INTO rpm_orders')));assert.equal(f.stats().email,0);assert.equal(f.stats().notices,0)}
});

test('closed sales reject order before database and notification side effects',async()=>{const f=fixture({salesAllowed:false});const r=await f.post();assert.equal(r.status,503);assert.equal((await r.json()).code,'SHOP_CLOSED');assert.deepEqual(f.calls,[]);assert.equal(f.stats().email,0)});
