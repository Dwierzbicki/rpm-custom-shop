import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../app/lib/payment-settings.ts',import.meta.url),'utf8');
const api={};
new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(api);
const {selectDelivery,publicPaymentSettings,availablePaymentMethods,DEFAULT_PAYMENT_SETTINGS}=api;
const both={pickupEnabled:true,courierEnabled:true};
test('incomplete bank configuration falls back to payment at pickup',()=>{
 const payments=publicPaymentSettings({...DEFAULT_PAYMENT_SETTINGS,bankTransferEnabled:true,bankAccount:'1234',transferRecipient:'RPM'});
 assert.equal(selectDelivery('courier',both,payments),'pickup');
 assert.deepEqual(availablePaymentMethods(payments,'courier'),[]);
 assert.deepEqual(availablePaymentMethods(payments,'pickup'),['pay_on_pickup']);
});
test('preserves usable preference and respects disabled delivery methods',()=>{
 const transfer={...DEFAULT_PAYMENT_SETTINGS,bankTransferEnabled:true};
 for(const preferred of ['courier','pickup'])assert.equal(selectDelivery(preferred,both,transfer),preferred);
 assert.equal(selectDelivery('pickup',{...both,pickupEnabled:false},transfer),'courier');
 assert.equal(selectDelivery('courier',{...both,courierEnabled:false},transfer),'pickup');
});
test('no supported pairing remains blocked',()=>{
 for(const shipping of [both,{...both,pickupEnabled:false},{...both,courierEnabled:false}]){
  const settings={...DEFAULT_PAYMENT_SETTINGS,payOnPickupEnabled:false};
  const method=selectDelivery('courier',shipping,settings);
  assert.equal(availablePaymentMethods(settings,method).length,0);
  assert.equal(shipping[method+'Enabled'],true);
 }
});
