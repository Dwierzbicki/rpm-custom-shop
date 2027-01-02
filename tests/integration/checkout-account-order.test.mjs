import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const pool=new Pool({connectionString:process.env.DATABASE_URL,max:2});
const load=(path,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const conn={'./db':{getDbPool:()=>pool},'node:crypto':crypto};
const lib=(p,deps={})=>load('app/lib/'+p+'.ts',deps);
const security=lib('native-auth-security',conn),auth=lib('native-customer-db',{...conn,'./native-auth-security':security}),dash=lib('customer-dashboard',{...conn,'./native-customer-db':auth,'./native-auth-security':security});
const notifications=lib('customer-notifications',{...conn,'./customer-dashboard':dash});
const config=lib('product-configuration'),manual=lib('manual-cart-review',{'./product-configuration':config}),idem=lib('order-idempotency',conn),shipping=lib('shipping'),payments=lib('payment-settings');
const email='checkout-'+crypto.randomUUID()+'@example.invalid',other=email.replace('checkout-','other-'),guest=email.replace('checkout-','guest-');
const keys=Array.from({length:6},()=>crypto.randomUUID());
let price=100,revokeBeforeWrite=null;const scheduled=[];
const initial=lib('order-email'),statusMail=lib('order-status-mail'),outbox=lib('order-notifications',{...conn,'./order-status-mail':statusMail});
const route=load('app/api/orders/route.ts',{'../../lib/shop-availability-db':{shopSalesAllowed:async()=>true},'../../lib/shop-closed-page':{},'next/server':{NextResponse:{json:(body,init)=>Response.json(body,init)},after:fn=>scheduled.push(fn)},'../../lib/customer-dashboard':dash,'../../lib/native-auth-security':security,'../../lib/customer-notifications':notifications,'../../lib/public-rate-limit':{allowPublicRequest:async()=>true},'../../lib/order-email':initial,'../../lib/order-notifications':outbox,'../../lib/payment-settings':payments,'../../lib/shipping':shipping,'../../lib/settings-db':{getPaymentSettings:async()=>payments.DEFAULT_PAYMENT_SETTINGS,getShippingSettings:async()=>shipping.DEFAULT_SHIPPING_SETTINGS},'../../lib/db':{getDbPool:()=>pool},'../../lib/catalog-db':{getCatalog:async()=>{if(revokeBeforeWrite){const t=revokeBeforeWrite;revokeBeforeWrite=null;await auth.revokeSession(t,true)}return [{id:1,sku:'TEST',name:'Fixture',price,visible:true}]}},'../../lib/manual-cart-review':manual,'../../lib/order-idempotency':idem});
const body={requestConfirmed:true,customer:{name:'Checkout fixture',email:guest,city:'Warsaw',postalCode:'00-001',address:'Fixture 1',accountId:'999',payment:{status:'paid'}},lines:[{productId:1,qty:2,unitPrice:1}],shippingMethod:'pickup',paymentMethod:'pay_on_pickup',expected:{unitPrices:[100],shippingCost:0,total:200},expectedAccountEmail:email};
function post(key,payload,token){return route.POST(new Request('https://rpmcustom.pl/api/orders',{method:'POST',headers:{origin:'https://rpmcustom.pl','Content-Type':'application/json','Idempotency-Key':key,...(token?{cookie:security.SESSION_COOKIE+'='+token}:{})},body:JSON.stringify(payload)}))}
async function user(mail){const link=await auth.issueLink(mail);assert.equal(await auth.completeLinkResult(link,mail,'fixture-hash','Fixture','2026-12-07-v1'),'created');const u=await auth.credential(mail);return {...u,token:await auth.createSession(u.id,u.password_hash)}}
test('real PostgreSQL checkout: concurrent retry, server ownership, guest isolation, price and revocation boundary',async()=>{
 const old=process.env.CUSTOMER_ACCOUNTS_ENABLED;process.env.CUSTOMER_ACCOUNTS_ENABLED='1';
 try{
 await dash.ensureDashboard();const a=await user(email),b=await user(other);
 const rs=await Promise.all([post(keys[0],body,a.token),post(keys[0],body,a.token)]);
 assert.deepEqual(rs.map(r=>r.status).sort(),[200,201]);const receipts=await Promise.all(rs.map(r=>r.json()));assert.equal(receipts[0].orderId,receipts[1].orderId);assert.equal(scheduled.length,1);const id=receipts[0].orderId;const queued=await outbox.orderNotificationHistory(id);assert.equal(queued.filter(r=>r.kind==='new').length,1);assert.equal(queued.find(r=>r.kind==='new').revision,0);assert.equal(queued.find(r=>r.kind==='new').state,'pending');
 assert.equal(receipts[0].total,200);assert.equal(receipts[0].payment.status,'pending');assert.equal(receipts[0].paymentInstructions,null);
 const stored=await pool.query('SELECT customer,items,total::float8 AS total FROM rpm_orders WHERE id=$1',[id]);assert.equal(stored.rows[0].customer.accountId,a.id);assert.equal(stored.rows[0].customer.email,guest);assert.ok(Number.isFinite(Date.parse(stored.rows[0].customer.requestConfirmedAt)));assert.equal(stored.rows[0].items[0].unitPrice,100);
 assert.equal((await notifications.listCustomerNotifications(a.id)).notifications.length,1);assert.equal((await notifications.listCustomerNotifications(b.id)).notifications.length,0);
 assert.equal((await dash.loadCustomerView(b.id,'orders')).orders.length,0);
 assert.equal((await post(keys[0],body,b.token)).status,401);
 const changedOwner={...body,expectedAccountEmail:other};assert.equal((await post(keys[0],changedOwner,b.token)).status,409);
 const legacyRetry=await post(keys[0],{...body,requestConfirmed:undefined},a.token);assert.equal(legacyRetry.status,200);assert.equal((await legacyRetry.json()).orderId,id);
 assert.equal((await post(keys[5],{...body,requestConfirmed:false},a.token)).status,400);
 price=110;const retry=await post(keys[0],body,a.token);assert.equal(retry.status,200);assert.equal((await retry.json()).total,200);
 const newPrice=await post(keys[1],body,a.token);assert.equal(newPrice.status,409);assert.equal((await newPrice.json()).code,'PRICE_CHANGED');assert.equal(scheduled.length,1);price=100;
 revokeBeforeWrite=a.token;const revoked=await post(keys[2],body,a.token);assert.equal(revoked.status,401);assert.equal((await revoked.json()).code,'SESSION_CHANGED');assert.equal((await post(keys[3],body,a.token)).status,401);
 const {expectedAccountEmail,...guestBody}=body;const guestResult=await post(keys[4],guestBody);assert.equal(guestResult.status,201);const guestReceipt=await guestResult.json();const g=await pool.query('SELECT customer FROM rpm_orders WHERE id=$1',[guestReceipt.orderId]);assert.equal(g.rows[0].customer.accountId,undefined);assert.equal((await post(keys[4],guestBody)).status,200);assert.equal(scheduled.length,2);assert.equal((await outbox.orderNotificationHistory(guestReceipt.orderId)).filter(r=>r.kind==='new').length,1);
 assert.equal((await dash.loadCustomerView(a.id,'orders')).orders.length,1);
 const claims=await pool.query('SELECT count(*)::int AS n FROM rpm_order_requests WHERE request_key=ANY($1::uuid[])',[keys]);assert.equal(claims.rows[0].n,2);
 }finally{
 if(old===undefined)delete process.env.CUSTOMER_ACCOUNTS_ENABLED;else process.env.CUSTOMER_ACCOUNTS_ENABLED=old;
 await pool.query('DELETE FROM rpm_order_requests WHERE request_key=ANY($1::uuid[])',[keys]).catch(()=>{});
 await pool.query("DELETE FROM rpm_order_notifications WHERE order_id IN (SELECT id FROM rpm_orders WHERE customer->>'email'=$1)",[guest]);
 await pool.query("DELETE FROM rpm_orders WHERE customer->>'email'=$1",[guest]);
 await pool.query('DELETE FROM rpm_native_auth_links WHERE email=ANY($1)',[[email,other]]);
 await pool.query('DELETE FROM rpm_native_customers WHERE email=ANY($1)',[[email,other]]);await pool.end();
 }
});
