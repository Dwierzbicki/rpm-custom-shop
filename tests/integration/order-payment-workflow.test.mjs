import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const pool=new Pool({connectionString:process.env.DATABASE_URL,max:3});
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const conn={'./db':{getDbPool:()=>pool},'node:crypto':crypto};
const lib=(p,deps={})=>load('app/lib/'+p+'.ts',deps);
const security=lib('native-auth-security',conn),auth=lib('native-customer-db',{...conn,'./native-auth-security':security}),dash=lib('customer-dashboard',{...conn,'./native-customer-db':auth,'./native-auth-security':security});
const customerNotices=lib('customer-notifications',{...conn,'./customer-dashboard':dash});
const lifecycle=lib('order-lifecycle'),mail=lib('order-status-mail'),outbox=lib('order-notifications',{...conn,'./order-status-mail':mail});
const scheduled=[];
const route=load('app/api/admin/orders/route.ts',{'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)},after:fn=>scheduled.push(fn)},'../../../lib/db':{getDbPool:()=>pool},'../../../lib/order-lifecycle':lifecycle,'../../../lib/native-auth-security':security,'../../../lib/customer-dashboard':dash,'../../../lib/customer-notifications':customerNotices,'../../../lib/order-status-mail':mail,'../../../lib/order-notifications':outbox});
const email='payment-'+crypto.randomUUID()+'@example.invalid',other=email.replace('payment-','other-');
async function user(mail){const link=await auth.issueLink(mail);assert.equal(await auth.completeLinkResult(link,mail,'fixture-hash','Fixture','2026-12-07-v1'),'created');return auth.credential(mail)}
function patch(payload,headers={}){return route.PATCH(new Request('https://rpmcustom.pl/api/admin/orders',{method:'PATCH',headers:{origin:'https://rpmcustom.pl','Content-Type':'application/json',...headers},body:JSON.stringify(payload)}))}
test('real PostgreSQL admin workflow: exact full payments/refunds, concurrent stale revision, atomic history and notices',async()=>{
 let id;
 try{
 await dash.ensureDashboard();const a=await user(email),b=await user(other);
 const inserted=await pool.query("INSERT INTO rpm_orders(customer,items,total,status) VALUES($1::jsonb,$2::jsonb,$3,'new') RETURNING id::text",[JSON.stringify({name:'Fixture',email,accountId:a.id,language:'pl',payment:{method:'bank_transfer',status:'pending'},shipping:{method:'courier'}}),JSON.stringify([{sku:'FIX',name:'Fixture',qty:1,unitPrice:3500}]),3500]);id=inserted.rows[0].id;
 const summary=await route.GET(new Request('https://rpmcustom.pl/api/admin/orders?view=summary&q='+encodeURIComponent(email)));assert.equal(summary.status,200);const summaryData=await summary.json();assert.equal(summaryData.orders.length,1);assert.equal(summaryData.orders[0].id,id);assert.equal(summaryData.orders[0].payment,'pending');assert.equal(summaryData.orders[0].name,'Fixture');assert.equal(summaryData.orders[0].customer,undefined);assert.equal(summaryData.orders[0].items,undefined);assert.equal(summaryData.hasMore,false);const missing=await route.GET(new Request('https://rpmcustom.pl/api/admin/orders?view=summary&q='+encodeURIComponent(email)+'&status=completed'));assert.equal((await missing.json()).orders.length,0);
 let rev=0,status='new';
 const req=action=>({id,revision:rev,expectedStatus:status,...action});
 const apply=async(action)=>{const r=await patch(req(action));assert.equal(r.status,200,await r.clone().text());const d=await r.json();rev=d.order.customer.lifecycle.revision;status=d.order.status;return d.order};
 const payment={action:'payment',target:'paid',verified:true,note:'Fixture payment',amount:3500},refund={action:'payment',target:'refunded',verified:true,note:'Fixture refund',amount:3500};
 assert.equal((await patch(req(payment))).status,400);
 assert.equal((await patch(req({action:'status',target:'confirmed',accepted:true,note:'Fixture accepted',leadTime:'3 weeks'}),{origin:'https://invalid.example'})).status,403);
 await apply({action:'status',target:'confirmed',accepted:true,note:'Fixture accepted',leadTime:'3 weeks'});
 assert.equal((await patch(req({...payment,amount:3499}))).status,400);
 const payResults=await Promise.all([patch(req(payment)),patch(req(payment))]);assert.deepEqual(payResults.map(r=>r.status).sort(),[200,409]);rev=2;
 assert.equal((await patch(req({action:'status',target:'cancelled',note:'Fixture cancellation'}))).status,400);
 await apply({action:'status',target:'processing'});
 await apply({action:'status',target:'shipped',carrier:'Fixture carrier',tracking:'TRACK-FIXTURE'});
 await apply({action:'status',target:'completed'});
 assert.equal((await patch(req({...refund,amount:3500.001}))).status,400);
 assert.equal((await patch(req({...refund,verified:false}))).status,400);
 const refundResults=await Promise.all([patch(req(refund)),patch(req(refund))]);assert.deepEqual(refundResults.map(r=>r.status).sort(),[200,409]);
 const result=await refundResults.find(r=>r.status===200).json();assert.equal(result.order.status,'completed');assert.equal(result.order.customer.payment.status,'refunded');assert.equal(result.order.customer.lifecycle.revision,6);assert.equal(result.order.customer.lifecycle.history.length,6);assert.equal(result.order.customer.lifecycle.tracking,'TRACK-FIXTURE');
 const notices=await outbox.orderNotificationHistory(id);assert.equal(notices.length,6);assert.equal(notices[0].kind,'refunded');assert.ok(notices.every(r=>r.state==='pending'));assert.equal(scheduled.length,6);
 const inApp=await customerNotices.listCustomerNotifications(a.id);assert.equal(inApp.notifications.length,6);assert.equal(inApp.notifications[0].kind,'refunded');assert.equal((await customerNotices.listCustomerNotifications(b.id)).notifications.length,0);
 const view=await dash.loadCustomerView(a.id,'orders');assert.equal(view.orders[0].paid_total,0);assert.equal(view.orders[0].refunded_total,3500);assert.equal(view.orders[0].status,'completed');assert.equal((await dash.loadCustomerView(b.id,'orders')).orders.length,0);
 }finally{
 // Never execute scheduled provider callbacks in this fixture.
 if(id){await pool.query('DELETE FROM rpm_order_notifications WHERE order_id=$1',[id]);await pool.query('DELETE FROM rpm_orders WHERE id=$1',[id])}
 await pool.query('DELETE FROM rpm_native_auth_links WHERE email=ANY($1)',[[email,other]]);
 await pool.query('DELETE FROM rpm_native_customers WHERE email=ANY($1)',[[email,other]]);await pool.end();
 }
});
