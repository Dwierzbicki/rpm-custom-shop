import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Pool} from 'pg';
import * as crypto from 'node:crypto';
import ts from 'typescript';
const pool=new Pool({connectionString:process.env.DATABASE_URL});
const load=(p,deps={})=>{const exports={};new Function('exports','require',ts.transpileModule(readFileSync(new URL('../../'+p,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,name=>{assert.ok(Object.hasOwn(deps,name),name);return deps[name]});return exports};
const native=load('app/lib/native-auth-security.ts',{'node:crypto':crypto}),security=load('app/lib/admin-session-security.ts',{'node:crypto':crypto});
const db=load('app/lib/admin-session-db.ts',{'./db':{getDbPool:()=>pool},'./native-auth-security':native,'./admin-session-security':security});
test('real PostgreSQL admin sessions revoke and prevent reuse of TOTP step',async()=>{const k=crypto.randomUUID(),step=Math.floor(Date.now()/30000);try{const results=await Promise.all([db.createAdminSession(k,step),db.createAdminSession(k,step)]);assert.equal(results.filter(Boolean).length,1);const a=results.find(Boolean);assert.equal(await db.verifyAdminSession(a,k),true);assert.equal(await db.verifyAdminSession(a,'wrong'),false);const b=await db.createAdminSession(k,null);await db.revokeAdminSession(a,k);assert.equal(await db.verifyAdminSession(a,k),false);assert.equal(await db.verifyAdminSession(b,k),true);const c=await db.createAdminSession(k,null);await db.revokeAdminSession(c,k,true);assert.equal(await db.verifyAdminSession(b,k),false);assert.equal(await db.verifyAdminSession(c,k),false);
 const active=await db.createAdminSession(k,null), expired=await db.createAdminSession(k,null);
 await pool.query("UPDATE rpm_admin_sessions SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",[native.tokenHash(expired)]);
 await db.revokeAdminSession(expired,k,true);
 assert.equal(await db.verifyAdminSession(active,k),true,'expired token cannot revoke active sessions');
 await db.revokeAdminSession(active,'wrong-key',true);
 assert.equal(await db.verifyAdminSession(active,k),true,'different credential cannot revoke session');
 const holder=await pool.connect();let revocation;
 try{
  await holder.query('BEGIN');
  await holder.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 93871))',[k]);
  revocation=db.revokeAdminSession(active,k,true);
  // Observe the actual lock wait rather than relying on a fixed sleep.
  let waiting=false;
  for(let i=0;i<100;i++){
   const r=await holder.query("SELECT EXISTS(SELECT 1 FROM pg_locks waiter JOIN pg_locks held ON waiter.locktype=held.locktype AND waiter.database=held.database AND waiter.classid=held.classid AND waiter.objid=held.objid AND waiter.objsubid=held.objsubid WHERE held.pid=pg_backend_pid() AND held.locktype='advisory' AND held.granted AND NOT waiter.granted) AS waiting");
   if(r.rows[0].waiting){waiting=true;break}
   await new Promise(resolve=>setTimeout(resolve,20));
  }
  assert.ok(waiting,'revocation must acquire the same credential advisory lock');
  // Simulate expiry while the revocation is waiting, before it can authorize.
  await holder.query("UPDATE rpm_admin_sessions SET expires_at=clock_timestamp()-interval '1 second' WHERE token_hash=$1",[native.tokenHash(active)]);
  const survivor=await holder.query("INSERT INTO rpm_admin_sessions(token_hash,credential_key,expires_at) VALUES($1,$2,clock_timestamp()+interval '1 hour') RETURNING token_hash",[native.tokenHash('z'.repeat(43)),k]);
  assert.equal(survivor.rowCount,1);
  await holder.query('COMMIT');
 }finally{await holder.query('ROLLBACK').catch(()=>{});holder.release();if(revocation)await revocation}
 assert.equal(await db.verifyAdminSession('z'.repeat(43),k),true,'token expiring during lock wait must not revoke another session');
 assert.equal(await db.verifyAdminSession(active,k),false);
 }finally{await pool.query('DELETE FROM rpm_admin_sessions WHERE credential_key=$1',[k]);await pool.query('DELETE FROM rpm_admin_totp_replay WHERE credential_key=$1',[k]);await pool.end()}});
