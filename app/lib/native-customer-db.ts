import {getDbPool} from './db';
import {newToken,tokenHash,validToken,SESSION_SECONDS,LINK_MINUTES} from './native-auth-security';
let setup:Promise<unknown>|undefined;
export async function ensureNativeAccounts(){
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_native_customers (
 id BIGSERIAL PRIMARY KEY,email text NOT NULL UNIQUE,password_hash text NOT NULL,display_name text NOT NULL DEFAULT '',
 verified_at timestamptz NOT NULL DEFAULT NOW(),password_changed_at timestamptz NOT NULL DEFAULT NOW());
 ALTER TABLE rpm_native_customers ADD COLUMN IF NOT EXISTS blocked_at timestamptz;
 ALTER TABLE rpm_native_customers ADD COLUMN IF NOT EXISTS last_login_at timestamptz;
 ALTER TABLE rpm_native_customers ADD COLUMN IF NOT EXISTS terms_version text;
 ALTER TABLE rpm_native_customers ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
 CREATE TABLE IF NOT EXISTS rpm_native_admin_actions (
 id BIGSERIAL PRIMARY KEY,customer_id bigint NOT NULL,action text NOT NULL CHECK(action IN ('block','unblock','revoke')),created_at timestamptz NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_native_admin_actions_customer ON rpm_native_admin_actions(customer_id,created_at DESC);
 CREATE TABLE IF NOT EXISTS rpm_native_auth_links (
 token_hash text PRIMARY KEY,email text NOT NULL,expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_native_auth_links_email ON rpm_native_auth_links(email);
 CREATE TABLE IF NOT EXISTS rpm_native_sessions (
 token_hash text PRIMARY KEY,customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW());
 CREATE INDEX IF NOT EXISTS rpm_native_sessions_customer ON rpm_native_sessions(customer_id);
 CREATE TABLE IF NOT EXISTS rpm_motolab_grants (
 id BIGSERIAL PRIMARY KEY,customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE,
 action text NOT NULL CHECK(action IN ('extend','revoke')),days integer NOT NULL,expires_at timestamptz,created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((action='revoke' AND days=0 AND expires_at IS NULL) OR (action='extend' AND days BETWEEN 1 AND 366 AND expires_at IS NOT NULL AND expires_at>created_at)));
 CREATE INDEX IF NOT EXISTS rpm_motolab_grants_owner ON rpm_motolab_grants(customer_id,id DESC);
 CREATE TABLE IF NOT EXISTS rpm_motolab_order_drafts (
 id BIGSERIAL PRIMARY KEY,customer_id bigint NOT NULL REFERENCES rpm_native_customers(id) ON DELETE CASCADE,
 request_key uuid NOT NULL,request_hash text NOT NULL CHECK(length(request_hash)=64),
 period integer NOT NULL CHECK(period IN (30,365)),currency text NOT NULL DEFAULT 'PLN' CHECK(currency='PLN'),
 commercial_revision bigint NOT NULL CHECK(commercial_revision>=0),base_minor integer NOT NULL CHECK(base_minor BETWEEN 100 AND 1000000),
 total_minor integer NOT NULL CHECK(total_minor BETWEEN 1 AND base_minor),discount_percent integer NOT NULL CHECK(discount_percent BETWEEN 0 AND 90),
 discount_code varchar(32),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK((discount_percent=0 AND discount_code IS NULL AND total_minor=base_minor) OR (discount_percent>0 AND discount_code IS NOT NULL AND total_minor=round(base_minor::numeric*(100-discount_percent)/100))),
 UNIQUE(customer_id,request_key));
 CREATE INDEX IF NOT EXISTS rpm_motolab_order_drafts_owner ON rpm_motolab_order_drafts(customer_id,id DESC)`);
 try{await setup}catch(e){setup=undefined;throw e}
}
export async function issueLink(email:string){
 await ensureNativeAccounts();const token=newToken(),db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 72719))',[email]);
  const blocked=await db.query('SELECT 1 FROM rpm_native_customers WHERE email=$1 AND blocked_at IS NOT NULL',[email]);
  if(blocked.rowCount){await db.query('ROLLBACK');return null}
  await db.query("INSERT INTO rpm_native_auth_links(token_hash,email,expires_at) VALUES($1,$2,NOW()+($3::int*interval '1 minute'))",[tokenHash(token),email,LINK_MINUTES]);
  await db.query('COMMIT');return token;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function discardLink(token:string){if(!validToken(token))return;await ensureNativeAccounts();await getDbPool().query('DELETE FROM rpm_native_auth_links WHERE token_hash=$1',[tokenHash(token)])}
export async function linkEmail(token:string){
 if(!validToken(token))return null;await ensureNativeAccounts();
 const r=await getDbPool().query<{email:string}>('SELECT email FROM rpm_native_auth_links WHERE token_hash=$1 AND expires_at>NOW() AND NOT EXISTS(SELECT 1 FROM rpm_native_customers c WHERE c.email=rpm_native_auth_links.email AND c.blocked_at IS NOT NULL)',[tokenHash(token)]);
 return r.rows[0]?.email??null;
}
export async function completeLink(token:string,email:string,passwordHash:string,name:string,termsVersion:string|null=null){return !!await completeLinkResult(token,email,passwordHash,name,termsVersion)}
export async function completeLinkResult(token:string,email:string,passwordHash:string,name:string,termsVersion:string|null=null):Promise<'created'|'changed'|null>{
 await ensureNativeAccounts();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  // Serialize all password changes for the same mailbox. Re-check token after locking.
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 72719))',[email]);
  const link=await db.query('DELETE FROM rpm_native_auth_links WHERE token_hash=$1 AND email=$2 AND expires_at>NOW() RETURNING email',[tokenHash(token),email]);
  if(!link.rowCount){await db.query('ROLLBACK');return null}
  const existing=await db.query('SELECT id FROM rpm_native_customers WHERE email=$1',[email]);
  if(!termsVersion&&!existing.rowCount){await db.query('ROLLBACK');return null}
  const user=await db.query<{id:string}>(`INSERT INTO rpm_native_customers(email,password_hash,display_name,terms_version,terms_accepted_at) VALUES($1,$2,$3,$4,CASE WHEN $4::text IS NULL THEN NULL ELSE NOW() END)
   ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,password_changed_at=NOW() WHERE rpm_native_customers.blocked_at IS NULL RETURNING id::text`,[email,passwordHash,name,termsVersion]);
  if(!user.rowCount){await db.query('ROLLBACK');return null}
  await db.query('DELETE FROM rpm_native_auth_links WHERE email=$1',[email]);
  await db.query('DELETE FROM rpm_native_sessions WHERE customer_id=$1',[user.rows[0].id]);
  await db.query('COMMIT');return existing.rowCount?'changed':'created';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function credential(email:string){
 await ensureNativeAccounts();const r=await getDbPool().query<{id:string;password_hash:string}>('SELECT id::text,password_hash FROM rpm_native_customers WHERE email=$1 AND blocked_at IS NULL',[email]);return r.rows[0]??null;
}
export async function createSession(id:string,expectedHash:string){
 await ensureNativeAccounts();const token=newToken(),db=await getDbPool().connect();
 try{await db.query('BEGIN');
  // Prevent a login racing a password reset from recreating an old session.
  const row=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND password_hash=$2 AND blocked_at IS NULL FOR UPDATE',[id,expectedHash]);
  if(!row.rowCount){await db.query('ROLLBACK');return null}
  await db.query("INSERT INTO rpm_native_sessions(token_hash,customer_id,expires_at) VALUES($1,$2,NOW()+($3::int*interval '1 second'))",[tokenHash(token),id,SESSION_SECONDS]);
  await db.query('DELETE FROM rpm_native_sessions WHERE customer_id=$1 AND (expires_at<=NOW() OR token_hash IN (SELECT token_hash FROM rpm_native_sessions WHERE customer_id=$1 ORDER BY created_at DESC OFFSET 10))',[id]);
  await db.query('UPDATE rpm_native_customers SET last_login_at=NOW() WHERE id=$1',[id]);
  await db.query('COMMIT');return token;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function nativeCustomer(token:string|undefined){
 if(!validToken(token))return null;await ensureNativeAccounts();
 const r=await getDbPool().query<{id:string;email:string;display_name:string}>('SELECT c.id::text,c.email,c.display_name FROM rpm_native_sessions s JOIN rpm_native_customers c ON c.id=s.customer_id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND c.blocked_at IS NULL',[tokenHash(token)]);
 return r.rows[0]??null;
}
export async function revokeSession(token:string|undefined,all=false){
 if(!validToken(token))return;await ensureNativeAccounts();
 const db=await getDbPool().connect(),hash=tokenHash(token);try{await db.query('BEGIN');const s=await db.query('SELECT customer_id FROM rpm_native_sessions WHERE token_hash=$1',[hash]);if(!s.rowCount){await db.query('COMMIT');return}const id=s.rows[0].customer_id;await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 FOR UPDATE',[id]);if(all)await db.query('DELETE FROM rpm_native_sessions WHERE customer_id=$1 AND EXISTS(SELECT 1 FROM rpm_native_sessions WHERE token_hash=$2 AND customer_id=$1 AND expires_at>clock_timestamp())',[id,hash]);else await db.query('DELETE FROM rpm_native_sessions WHERE customer_id=$1 AND token_hash=$2',[id,hash]);await db.query('COMMIT')}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function cleanNativeAuth(){
 await ensureNativeAccounts();await getDbPool().query('DELETE FROM rpm_native_auth_links WHERE expires_at<=NOW(); DELETE FROM rpm_native_sessions WHERE expires_at<=NOW()');
}

export type AdminCustomerAction='block'|'unblock'|'revoke';
export async function manageNativeCustomer(id:string,action:AdminCustomerAction){
 await ensureNativeAccounts();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  const found=await db.query<{email:string}>('SELECT email FROM rpm_native_customers WHERE id=$1',[id]);
  if(!found.rowCount){await db.query('ROLLBACK');return false}
  const email=found.rows[0].email;
  // Same mailbox lock ordering as link issuance and password setup; row lock serializes logins.
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 72719))',[email]);
  const row=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 FOR UPDATE',[id]);
  if(!row.rowCount){await db.query('ROLLBACK');return false}
  if(action==='block')await db.query('UPDATE rpm_native_customers SET blocked_at=COALESCE(blocked_at,NOW()) WHERE id=$1',[id]);
  if(action==='unblock')await db.query('UPDATE rpm_native_customers SET blocked_at=NULL WHERE id=$1',[id]);
  // Never revive previously issued links or sessions, including after unblocking.
  await db.query('DELETE FROM rpm_native_auth_links WHERE email=$1',[email]);
  await db.query('DELETE FROM rpm_native_sessions WHERE customer_id=$1',[id]);
  await db.query('INSERT INTO rpm_native_admin_actions(customer_id,action) VALUES($1,$2)',[id,action]);
  await db.query('COMMIT');return true;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
