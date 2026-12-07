import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const exports={};
vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../app/lib/order-lifecycle.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports});
const {applyOrderAction,paymentState,workflowState,nextStatuses}=exports;
const now='2026-01-01T10:00:00Z';
const base=(method='courier')=>({status:'new',total:3500,customer:{name:'Fixture',payment:{method:method==='pickup'?'pay_on_pickup':'bank_transfer',status:'pending'},shipping:{method},notes:'original'}});
function act(order,action){return applyOrderAction(order,{revision:workflowState(order.customer).revision,expectedStatus:order.status,...action},now)}
function ok(order,action){const result=act(order,action);assert.equal(result.ok,true,result.error);return {...order,status:result.status,customer:result.customer}}
const confirm={action:'status',target:'confirmed',accepted:true,note:'Accepted by email',leadTime:'3 weeks'};
test('courier workflow requires real acceptance, full payment and tracking; history is append-only',()=>{
 let order=base();assert.equal(act(order,{...confirm,accepted:false}).ok,false);
 order=ok(order,confirm);assert.equal(act(order,{action:'status',target:'processing'}).ok,false);
 assert.equal(act(order,{action:'payment',target:'paid',verified:true,note:'bank reference',amount:3499}).ok,false);
 order=ok(order,{action:'payment',target:'paid',verified:true,note:'bank reference',amount:3500});
 order=ok(order,{action:'status',target:'processing'});
 assert.equal(act(order,{action:'status',target:'shipped'}).ok,false);
 order=ok(order,{action:'status',target:'shipped',carrier:'Fixture',tracking:'TRACK-1'});
 order=ok(order,{action:'status',target:'completed'});
 assert.equal(order.customer.notes,'original');assert.equal(paymentState(order.customer),'paid');assert.equal(workflowState(order.customer).history.length,5);assert.equal(workflowState(order.customer).tracking,'TRACK-1');
 assert.equal(nextStatuses(order).length,0);
});
test('pickup can be prepared before payment but cannot be completed unpaid',()=>{
 let order=ok(base('pickup'),confirm);order=ok(order,{action:'status',target:'processing'});
 assert.equal(act(order,{action:'status',target:'completed'}).ok,false);
 order=ok(order,{action:'payment',target:'paid',verified:true,note:'cash',amount:3500});
 assert.equal(ok(order,{action:'status',target:'completed'}).status,'completed');
});
test('cancellation of a paid unshipped order requires recorded refund',()=>{
 let order=ok(base(),confirm);order=ok(order,{action:'payment',target:'paid',verified:true,note:'bank',amount:3500});
 assert.equal(act(order,{action:'status',target:'cancelled',note:'Cancelled'}).ok,false);
 order=ok(order,{action:'payment',target:'refunded',verified:true,note:'Refund reference',amount:3500});
 assert.equal(ok(order,{action:'status',target:'cancelled',note:'Cancelled'}).status,'cancelled');
});
test('stale status or revision rejects update and legacy payment remains unknown',()=>{
 const order=ok(base(),confirm);
 assert.equal(applyOrderAction(order,{revision:0,expectedStatus:'new',...confirm},now).conflict,true);
 assert.equal(paymentState({}), 'unknown');
 assert.equal(act({status:'shipped',total:3500,customer:{}},{action:'status',target:'completed'}).ok,false);
});

test('refunded orders cannot restart fulfilment or ship',()=>{
 for(const status of ['confirmed','processing'])for(const method of ['courier','pickup']){
  const order={...base(method),status};order.customer.payment.status='refunded';
  assert.deepEqual(Array.from(nextStatuses(order)),['cancelled']);
 }
});

test('full refund requires exact amount and can be recorded after shipment or completion without changing fulfilment',()=>{for(const status of ['shipped','completed','cancelled','new']){const order={...base(),status};order.customer.payment.status='paid';for(const amount of [undefined,0,3499,3500.001,3501,Infinity,'3500'])assert.equal(act(order,{action:'payment',target:'refunded',verified:true,note:'Refund',amount}).ok,false);const refunded=ok(order,{action:'payment',target:'refunded',verified:true,note:'Refund ref',amount:3500});assert.equal(refunded.status,status);assert.equal(paymentState(refunded.customer),'refunded');assert.equal(act(refunded,{action:'payment',target:'refunded',verified:true,note:'Duplicate',amount:3500}).ok,false);if(status==='new')assert.deepEqual(Array.from(nextStatuses(refunded)),['cancelled']);}const paidNew=base();paidNew.customer.payment.status='paid';assert.equal(nextStatuses(paidNew).includes('cancelled'),false);});
