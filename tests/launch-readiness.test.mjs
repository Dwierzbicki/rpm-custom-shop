import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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
 assert.equal(p.validPolishAccount('PL94BARC10201530093459'),false);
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
