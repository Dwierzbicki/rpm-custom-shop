import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const source=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
function load(path,extra={}){
 const exports={};
 vm.runInNewContext(ts.transpileModule(source(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports,process:{env:{}},console, ...extra});
 return exports;
}
const p=load('app/lib/payment-settings.ts');
const account='PL61109010140000071219812874'; // standard checksum example; never used as production data
test('Polish NRB and IBAN checksum validation',()=>{
 assert.equal(p.validPolishAccount(account),true);
 assert.equal(p.validPolishAccount(account.slice(2)),true);
 assert.equal(p.validPolishAccount('PL00'+account.slice(4)),false);
 assert.equal(p.validPolishAccount('PL00ABCD0000000000000000'),false);
});
test('invalid bank details and test instructions cannot be offered publicly',()=>{
 const settings={...p.DEFAULT_PAYMENT_SETTINGS,bankTransferEnabled:true,bankAccount:account,transferRecipient:'Fixture',transferInstructions:'TEST TEST'};
 assert.ok(p.paymentSettingsIssue(settings));
 assert.equal(p.publicPaymentSettings(settings).bankTransferEnabled,false);
 const valid=p.publicPaymentSettings({...settings,transferInstructions:'Po potwierdzeniu'});
 assert.equal(valid.bankTransferEnabled,true);
 assert.equal(valid.bankAccount,'');
 assert.equal(valid.transferRecipient,'');
});
test('new order receipts do not solicit payment and require idempotency',()=>{
 const s=source('app/api/orders/route.ts');
 assert.match(s,/paymentInstructions:null/);
 assert.match(s,/requestOnly:true/);
 assert.match(s,/if\(!isValidIdempotencyKey\(keyHeader\)\)/);
});
test('public FMIC request requires both catalog and explicit quote opt-in',()=>{
 const s=source('app/api/catalog/quote-request/route.ts');
 assert.match(s,/!isFmicCatalogEnabled\(\)/);
 assert.match(s,/FMIC_PUBLIC_QUOTE_ENABLED/);
});
test('production email remains opt-in and requests have non-binding wording',async()=>{
 const logs=[],calls=[],email=load('app/lib/order-email.ts',{process:{env:{EMAIL_MODE:'production',RESEND_API_KEY:'fixture',EMAIL_FROM:'RPM <orders@rpmcustom.pl>'}},console:{warn:(...x)=>logs.push(x),error:()=>{},info:()=>{}},fetch:async(...a)=>{calls.push(a);return {ok:true}},AbortSignal});
 const data={orderId:'1',language:'pl',customerName:'Fixture',customerEmail:'qa@example.invalid',items:[],subtotal:0,shippingCost:0,total:0,shippingMethod:'pickup',paymentMethod:'pay_on_pickup',paymentInstructions:null,requestOnly:true};
 assert.match(email.orderMailPreview(data).text,/Nie dokonuj płatności/);
 await email.handleOrderEmail(data);assert.equal(calls.length,0);assert.equal(logs.length,1);
});

test('verified production sender targets the buyer and optional operator exactly once per message',async()=>{
 const calls=[];
 const email=load('app/lib/order-email.ts',{process:{env:{EMAIL_MODE:'production',EMAIL_PRODUCTION_VERIFIED:'1',RESEND_API_KEY:'fixture',EMAIL_FROM:'RPM <orders@rpmcustom.pl>',ORDER_NOTIFY_EMAIL:'operator@example.invalid'}},console:{warn:()=>{},error:()=>{},info:()=>{}},fetch:async(url,request)=>{calls.push({url,request});return {ok:true}},AbortSignal});
 await email.handleOrderEmail({orderId:'91',language:'pl',customerName:'Fixture',customerEmail:'buyer@example.invalid',items:[],subtotal:0,shippingCost:0,total:0,shippingMethod:'pickup',paymentMethod:'pay_on_pickup',paymentInstructions:null,requestOnly:true});
 assert.equal(calls.length,2);
 assert.equal(JSON.parse(calls[0].request.body).to[0],'buyer@example.invalid');
 assert.equal(JSON.parse(calls[1].request.body).to[0],'operator@example.invalid');
 assert.equal(calls[0].request.headers['Idempotency-Key'],'rpm-order-91-customer');
 assert.equal(calls[1].request.headers['Idempotency-Key'],'rpm-order-91-admin');
 assert.match(JSON.parse(calls[0].request.body).text,/Nie dokonuj płatności/);
});
test('public FMIC requests do not depend on the pilot password when explicitly enabled',async()=>{
 for(const [env,status,last] of [[{},503,null],[{FMIC_PUBLIC_CATALOG_ENABLED:'1'},503,null],[{FMIC_PUBLIC_CATALOG_ENABLED:'1',FMIC_PUBLIC_QUOTE_ENABLED:'1'},201,new Date().toISOString()],[{FMIC_PUBLIC_CATALOG_ENABLED:'1',FMIC_PUBLIC_QUOTE_ENABLED:'1'},503,null],[{FMIC_PUBLIC_CATALOG_ENABLED:'1',FMIC_PUBLIC_QUOTE_ENABLED:'1'},503,'2020-01-01T00:00:00Z'],[{SITE_LOCK_ENABLED:'1'},201,null]]){
  const access=load('app/lib/fmic-catalog-access.ts',{process:{env}});
  const security=load('app/lib/native-auth-security.ts',{process:{env},URL,TextDecoder,require:name=>{assert.equal(name,'node:crypto');return crypto}});
  let inserts=0;const db={query:async(sql)=>sql.startsWith('SELECT imported_at')?{rows:last?[{imported_at:last}]:[]}:sql.startsWith('SELECT id')?{rows:[]}:sql.startsWith('SELECT sku')?{rows:[{sku:'QA',name:'Fixture',available:true,proposed_gross:100,updated_at:'2026-01-01'}]}:(inserts++,{rowCount:1,rows:[{id:'12'}]})};
  const deps={'../../../lib/shop-availability-db':{shopSalesAllowed:async()=>true},'../../../lib/shop-closed-page':{},'../../../lib/fmic-feed-history':{setupFeedHistory:async()=>{}},'../../../lib/fmic-sync-policy':load('app/lib/fmic-sync-policy.ts'),'../../../lib/native-auth-security':security,'next/server':{NextResponse:{json:Response.json}},'../../../lib/db':{getDbPool:()=>db},'../../../lib/fmic-quote-requests':{ensureFmicRequests:async()=>{}},'../../../lib/fmic-category-membership':{visibleCatalog:'true'},'../../../lib/order-idempotency':{isValidIdempotencyKey:()=>true,orderRequestHash:()=> 'hash'},'../../../lib/fmic-catalog-access':access,'../../../lib/public-rate-limit':{allowPublicRequest:async()=>true}};
  const route=load('app/api/catalog/quote-request/route.ts',{process:{env},URL,require:name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]}});
  const response=await route.POST(new Request('https://example.test/api/catalog/quote-request',{method:'POST',headers:{origin:'https://example.test',host:'example.test','content-type':'application/json','idempotency-key':'fixture'},body:JSON.stringify({name:'Fixture',email:'qa@example.invalid',postalCode:'',notes:'',consent:true,lines:[{sku:'QA',qty:2,price:100}]})}));
  assert.equal(response.status,status,JSON.stringify(env));
  if(status===201)assert.equal((await response.json()).subtotal,200);else{assert.equal(inserts,0);if(env.FMIC_PUBLIC_QUOTE_ENABLED==='1')assert.equal((await response.json()).error,'FEED_STALE')}
 }
});
test('rate limiter rejects requests after the persistent counter reaches the limit',async()=>{
 let hits=0,created=0;
 const db={query:async(sql,args)=>{if(sql.startsWith('CREATE TABLE')){created++;return {rows:[]}}if(sql.startsWith('INSERT INTO')){assert.equal(args[0].length,64);return {rows:[{hits:++hits}]}}return {rows:[]}}};
 const {createHash}=await import('node:crypto');
 const api=load('app/lib/public-rate-limit.ts',{require:name=>name==='node:crypto'?{createHash}:{getDbPool:()=>db}});
 const request=new Request('https://example.test',{headers:{'x-forwarded-for':'192.0.2.1'}});
 assert.equal(await api.allowPublicRequest(request,'qa',2,60),true);
 assert.equal(await api.allowPublicRequest(request,'qa',2,60),true);
 assert.equal(await api.allowPublicRequest(request,'qa',2,60),false);
 assert.equal(created,1);
});
