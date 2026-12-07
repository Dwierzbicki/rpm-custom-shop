import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const load=(p,deps)=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const security=load('app/lib/native-auth-security.ts',{'node:crypto':crypto});
const db=load('app/lib/native-customer-db.ts',{'./db':{getDbPool:()=>pool},'./native-auth-security':security});
test('real PostgreSQL activation, single use, concurrent reset, session isolation and revocation',async()=>{
 const email='native-'+crypto.randomUUID()+'@example.invalid',other=email.replace('native-','other-');
 try{
  await db.ensureNativeAccounts();
  const token=await db.issueLink(email);
  assert.equal(await db.credential(email),null);assert.equal(await db.linkEmail(token),email);
  assert.equal(await db.completeLinkResult(token,email,'fixture-hash-one','Fixture','2026-12-07-v1'),'created');assert.equal(await db.completeLink(token,email,'fixture-hash-two','Fixture'),false);
  assert.equal((await pool.query('SELECT terms_version FROM rpm_native_customers WHERE email=$1',[email])).rows[0].terms_version,'2026-12-07-v1');
  const user=await db.credential(email),session=await db.createSession(user.id,user.password_hash);
  assert.equal((await db.nativeCustomer(session)).email,email);
  const otherToken=await db.issueLink(other);await db.completeLink(otherToken,other,'other-hash','Other','2026-12-07-v1');
  const otherUser=await db.credential(other),otherSession=await db.createSession(otherUser.id,otherUser.password_hash);
  const dash=load('app/lib/customer-dashboard.ts',{'node:crypto':crypto,'./db':{getDbPool:()=>pool},'./native-customer-db':db,'./native-auth-security':security});
  await dash.ensureDashboard();
  const notifications=load('app/lib/customer-notifications.ts',{'./db':{getDbPool:()=>pool},'./customer-dashboard':dash});
  const item={sku:'TEST',name:'Fixture',productId:1,qty:2,unitPrice:10,options:{}};
  assert.equal(await dash.saveGarage(user.id,item,session),true);
  assert.equal((await dash.loadDashboard(user.id)).garage.length,1);assert.equal((await dash.loadDashboard(otherUser.id)).garage.length,0);
  try{
   await pool.query("INSERT INTO rpm_orders(customer,items,total,status) VALUES($1::jsonb,$2::jsonb,25,'completed'),($3::jsonb,$2::jsonb,25,'new'),($4::jsonb,$2::jsonb,25,'cancelled')",[JSON.stringify({accountId:user.id,payment:{status:'paid'}}),JSON.stringify([item]),JSON.stringify({accountId:user.id,payment:{status:'pending'}}),JSON.stringify({accountId:user.id,payment:{status:'paid'}})]);
   const d=await dash.loadDashboard(user.id),otherData=await dash.loadDashboard(otherUser.id);assert.equal(d.stats.orders,3);assert.equal(d.stats.purchased,2);assert.equal(d.stats.spent,25);assert.equal(otherData.stats.orders,0);
   const orderId=d.orders[0].id,client=await pool.connect();try{await client.query('BEGIN');await notifications.enqueueCustomerNotification(client,user.id,orderId,1,'cancelled');await notifications.enqueueCustomerNotification(client,user.id,orderId,1,'cancelled');await client.query('COMMIT')}finally{client.release()}
   const list=await notifications.listCustomerNotifications(user.id);assert.equal(list.notifications.length,1);assert.equal(await notifications.notificationCount(user.id),1);assert.equal(await notifications.notificationCount(otherUser.id),0);assert.equal(await notifications.markCustomerNotifications(otherUser.id,list.notifications[0].id,false,otherSession),0);assert.equal(await notifications.markCustomerNotifications(user.id,list.notifications[0].id,false,session),1);assert.equal(await notifications.notificationCount(user.id),0);
   await pool.query("UPDATE rpm_orders SET customer=customer||'{\"internalMargin\":999}'::jsonb,items=items||'[{\"sku\":\"EXTRA\",\"name\":\"Fixture\",\"qty\":1,\"unitPrice\":1,\"internalCost\":123}]'::jsonb WHERE id=$1",[orderId]);const projected=await dash.exportAccount(user.id);assert.ok(!JSON.stringify(projected).includes('internalMargin'));assert.ok(!JSON.stringify(projected).includes('internalCost'));const customer=await dash.loadCustomerView(user.id,'orders');assert.equal(customer.orders.length,3);assert.equal(customer.hasMore,false);assert.ok(!('stats' in customer));assert.equal(customer.orders.find(o=>o.status==='completed').paid_total,25);assert.equal(customer.orders.find(o=>o.status==='new').paid_total,0);assert.equal((await dash.loadCustomerView(otherUser.id,'orders')).orders.length,0);assert.deepEqual(await dash.loadCustomerView(user.id,'security'),{});
  }finally{await pool.query("DELETE FROM rpm_orders WHERE customer->>'accountId'=$1",[user.id])}
  const privacy=await dash.submitPrivacyRequest(user.id,'closure',session);assert.equal((await dash.submitPrivacyRequest(user.id,'closure',session)).id,privacy.id);
  const exported=await dash.exportAccount(user.id);assert.equal(exported.account.email,email);assert.equal(exported.garage.length,1);assert.equal(exported.privacyRequests.length,1);assert.ok(!JSON.stringify(exported).includes('password_hash'));assert.equal((await dash.exportAccount(otherUser.id)).privacyRequests.length,0);
  await pool.query('DELETE FROM rpm_customer_privacy_requests WHERE customer_id=$1',[user.id]);
  const reset=await db.issueLink(email),second=await db.issueLink(email);
  const outcomes=await Promise.all([db.completeLinkResult(reset,email,'new-hash-one',''),db.completeLinkResult(second,email,'new-hash-two','')]);assert.deepEqual(outcomes.filter(Boolean),['changed']);
  assert.equal(await db.nativeCustomer(session),null);assert.equal(await db.createSession(user.id,user.password_hash),null);
  assert.equal((await db.nativeCustomer(otherSession)).email,other);
  const changed=await db.credential(email),a=await db.createSession(changed.id,changed.password_hash),b=await db.createSession(changed.id,changed.password_hash);
  await db.revokeSession(a,true);assert.equal(await dash.saveGarage(changed.id,item,a),false);assert.equal(await dash.pauseCustomerDynoUsage(changed.id,a),false);assert.equal(await db.nativeCustomer(a),null);assert.equal(await db.nativeCustomer(b),null);assert.ok(await db.nativeCustomer(otherSession));
  const beforeBlock=await db.issueLink(email),active=await db.createSession(changed.id,changed.password_hash);
  assert.equal(await db.manageNativeCustomer(changed.id,'block'),true);
  assert.equal(await db.nativeCustomer(active),null);assert.equal(await db.credential(email),null);assert.equal(await db.issueLink(email),null);
  assert.equal(await db.completeLink(beforeBlock,email,'blocked-hash',''),false);
  assert.equal(await db.createSession(changed.id,changed.password_hash),null);
  assert.ok(await db.nativeCustomer(otherSession));
  assert.equal(await db.manageNativeCustomer(changed.id,'unblock'),true);
  assert.equal(await db.linkEmail(beforeBlock),null);assert.equal(await db.nativeCustomer(active),null);
  const reopened=await db.createSession(changed.id,changed.password_hash);assert.ok(await db.nativeCustomer(reopened));
  assert.equal(await db.manageNativeCustomer(changed.id,'revoke'),true);assert.equal(await db.nativeCustomer(reopened),null);
  const history=await pool.query('SELECT action FROM rpm_native_admin_actions WHERE customer_id=$1 ORDER BY id',[changed.id]);assert.deepEqual(history.rows.map(r=>r.action),['block','unblock','revoke']);
  await pool.query('DELETE FROM rpm_native_admin_actions WHERE customer_id=$1',[changed.id]);
  const discarded=await db.issueLink(email);await db.discardLink(discarded);assert.equal(await db.linkEmail(discarded),null);
  const expired=await db.issueLink(email);await pool.query("UPDATE rpm_native_auth_links SET expires_at=NOW()-interval '1 minute' WHERE token_hash=$1",[security.tokenHash(expired)]);assert.equal(await db.linkEmail(expired),null);assert.equal(await db.completeLink(expired,email,'bad',''),false);
 }finally{await pool.query('DELETE FROM rpm_native_auth_links WHERE email=ANY($1)',[[email,other]]);await pool.query('DELETE FROM rpm_native_customers WHERE email=ANY($1)',[[email,other]]);await pool.end()}
});
