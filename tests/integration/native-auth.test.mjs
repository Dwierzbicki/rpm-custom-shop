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
  assert.equal(await db.completeLink(token,email,'fixture-hash-one','Fixture'),true);assert.equal(await db.completeLink(token,email,'fixture-hash-two','Fixture'),false);
  const user=await db.credential(email),session=await db.createSession(user.id,user.password_hash);
  assert.equal((await db.nativeCustomer(session)).email,email);
  const otherToken=await db.issueLink(other);await db.completeLink(otherToken,other,'other-hash','Other');
  const otherUser=await db.credential(other),otherSession=await db.createSession(otherUser.id,otherUser.password_hash);
  const reset=await db.issueLink(email),second=await db.issueLink(email);
  const outcomes=await Promise.all([db.completeLink(reset,email,'new-hash-one',''),db.completeLink(second,email,'new-hash-two','')]);assert.equal(outcomes.filter(Boolean).length,1);
  assert.equal(await db.nativeCustomer(session),null);assert.equal(await db.createSession(user.id,user.password_hash),null);
  assert.equal((await db.nativeCustomer(otherSession)).email,other);
  const changed=await db.credential(email),a=await db.createSession(changed.id,changed.password_hash),b=await db.createSession(changed.id,changed.password_hash);
  await db.revokeSession(a,true);assert.equal(await db.nativeCustomer(a),null);assert.equal(await db.nativeCustomer(b),null);assert.ok(await db.nativeCustomer(otherSession));
  const discarded=await db.issueLink(email);await db.discardLink(discarded);assert.equal(await db.linkEmail(discarded),null);
  const expired=await db.issueLink(email);await pool.query("UPDATE rpm_native_auth_links SET expires_at=NOW()-interval '1 minute' WHERE token_hash=$1",[security.tokenHash(expired)]);assert.equal(await db.linkEmail(expired),null);assert.equal(await db.completeLink(expired,email,'bad',''),false);
 }finally{await pool.query('DELETE FROM rpm_native_auth_links WHERE email=ANY($1)',[[email,other]]);await pool.query('DELETE FROM rpm_native_customers WHERE email=ANY($1)',[[email,other]]);await pool.end()}
});
