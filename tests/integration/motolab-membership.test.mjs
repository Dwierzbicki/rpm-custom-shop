import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
test('real PostgreSQL MotoLab pilot grants expire, isolate accounts, serialize edits and preserve privacy export',async()=>{
 const pool=new Pool({connectionString:process.env.DATABASE_URL,max:3});
 const conn={'./db':{getDbPool:()=>pool},'node:crypto':crypto};
 const auth=load('app/lib/native-customer-db.ts',{...conn,'./native-auth-security':load('app/lib/native-auth-security.ts',conn)});
 const model=load('app/lib/motolab-membership.ts');
 const db=load('app/lib/motolab-membership-db.ts',{...conn,'./native-customer-db':auth,'./motolab-membership':model});
 const email='motolab-'+crypto.randomUUID()+'@example.invalid',other=email.replace('motolab-','other-');
 let a,b;
 try{
  await auth.ensureNativeAccounts();
  const insert=async email=>(await pool.query("INSERT INTO rpm_native_customers(email,password_hash) VALUES($1,'fixture') RETURNING id::text",[email])).rows[0].id;
  a=await insert(email);b=await insert(other);
  const base={customerId:a,plan:'pro',days:30,expectedVersion:null};
  assert.deepEqual(await db.readMotoLabMembership(a),{plan:'free',effectivePlan:'free',expiresAt:null,version:null,changedAt:null,expired:false});
  const result=await Promise.all([db.grantMotoLabMembership(base),db.grantMotoLabMembership({...base,plan:'business'})]);
  assert.deepEqual(result.sort(),['conflict','saved']);
  const one=await db.readAdminMotoLabMembership(a);assert.equal(one.events.length,1);assert.equal(one.membership.version,one.events[0].version);
  assert.equal((Date.parse(one.membership.expiresAt)-Date.parse(one.membership.changedAt))/86400000,30);
  assert.equal((await db.readMotoLabMembership(b)).effectivePlan,'free');
  // Simulate elapsed time, preserving the database constraint that the expiry follows creation.
  await pool.query("UPDATE rpm_motolab_grants SET created_at=NOW()-interval '2 days',expires_at=NOW()-interval '1 day' WHERE customer_id=$1",[a]);
  const expired=await db.readMotoLabMembership(a);assert.equal(expired.effectivePlan,'free');assert.equal(expired.expired,true);
  assert.equal(await db.grantMotoLabMembership({...base,plan:'business',days:90,expectedVersion:expired.version}),'saved');
  const current=await db.readMotoLabMembership(a);assert.equal(current.effectivePlan,'business');
  await pool.query('UPDATE rpm_native_customers SET blocked_at=NOW() WHERE id=$1',[a]);
  assert.equal(await db.readMotoLabMembership(a),null);
  assert.equal(await db.grantMotoLabMembership({...base,expectedVersion:current.version}),'blocked');
  assert.equal(await db.grantMotoLabMembership({...base,plan:'free',days:0,expectedVersion:current.version}),'saved');
  await pool.query('UPDATE rpm_native_customers SET blocked_at=NULL WHERE id=$1',[a]);
  assert.equal((await db.readMotoLabMembership(a)).effectivePlan,'free');
  const dash=load('app/lib/customer-dashboard.ts',{...conn,'./native-customer-db':auth,'./native-auth-security':load('app/lib/native-auth-security.ts',conn)});
  assert.equal((await dash.exportAccount(a)).motolabGrants.length,3);assert.deepEqual((await dash.exportAccount(b)).motolabGrants,[]);
  await pool.query('DELETE FROM rpm_native_customers WHERE id=$1',[a]);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM rpm_motolab_grants WHERE customer_id=$1',[a])).rows[0].n,0);
  assert.equal(await db.grantMotoLabMembership(base),'missing');
 }finally{await pool.query('DELETE FROM rpm_native_customers WHERE email=ANY($1)',[[email,other]]).catch(()=>{});await pool.end()}
});
