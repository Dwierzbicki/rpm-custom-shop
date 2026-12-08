import {getDbPool} from './db';
import {newToken,tokenHash,validToken} from './native-auth-security';
import {ADMIN_SECONDS} from './admin-session-security';
let schema:Promise<unknown>|undefined;
export async function ensureAdminSessions(){
 schema??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_admin_sessions(token_hash text PRIMARY KEY,credential_key text NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW(),expires_at timestamptz NOT NULL); CREATE INDEX IF NOT EXISTS rpm_admin_sessions_expiry ON rpm_admin_sessions(expires_at); CREATE INDEX IF NOT EXISTS rpm_admin_sessions_key ON rpm_admin_sessions(credential_key,created_at DESC); CREATE TABLE IF NOT EXISTS rpm_admin_totp_replay(credential_key text NOT NULL,step bigint NOT NULL,PRIMARY KEY(credential_key,step))`);
 try{await schema}catch(e){schema=undefined;throw e}
}
export async function createAdminSession(credentialKey:string,totpStep:number|null,oldToken?:string){
 await ensureAdminSessions();const db=await getDbPool().connect(),token=newToken();
 try{await db.query('BEGIN');await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 93871))',[credentialKey]);
 if(totpStep!==null){const used=await db.query('INSERT INTO rpm_admin_totp_replay(credential_key,step) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING step',[credentialKey,totpStep]);if(!used.rowCount){await db.query('ROLLBACK');return null}}
 await db.query('DELETE FROM rpm_admin_totp_replay WHERE step<$1',[Math.floor(Date.now()/30000)-10]);
 if(validToken(oldToken))await db.query('DELETE FROM rpm_admin_sessions WHERE token_hash=$1 AND credential_key=$2',[tokenHash(oldToken),credentialKey]);
 await db.query("INSERT INTO rpm_admin_sessions(token_hash,credential_key,expires_at) VALUES($1,$2,NOW()+($3::int*interval '1 second'))",[tokenHash(token),credentialKey,ADMIN_SECONDS]);
 await db.query('DELETE FROM rpm_admin_sessions WHERE expires_at<=NOW() OR (credential_key=$1 AND token_hash IN (SELECT token_hash FROM rpm_admin_sessions WHERE credential_key=$1 ORDER BY created_at DESC,token_hash OFFSET 10))',[credentialKey]);await db.query('COMMIT');return token
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function verifyAdminSession(token:string|undefined,credentialKey:string){
 if(!validToken(token))return false;await ensureAdminSessions();const r=await getDbPool().query('SELECT 1 FROM rpm_admin_sessions WHERE token_hash=$1 AND credential_key=$2 AND expires_at>NOW()',[tokenHash(token),credentialKey]);return !!r.rowCount
}
export async function revokeAdminSession(token:string|undefined,credentialKey:string,all=false){
 if(!validToken(token))return;await ensureAdminSessions();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  // Serialize revocation with session creation and rotation for the same credential.
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 93871))',[credentialKey]);
  // Transaction NOW() predates a possible lock wait; check expiry at authorization time.
  if(all)await db.query('DELETE FROM rpm_admin_sessions WHERE credential_key=$2 AND EXISTS(SELECT 1 FROM rpm_admin_sessions WHERE token_hash=$1 AND credential_key=$2 AND expires_at>clock_timestamp())',[tokenHash(token),credentialKey]);
  else await db.query('DELETE FROM rpm_admin_sessions WHERE token_hash=$1 AND credential_key=$2',[tokenHash(token),credentialKey]);
  await db.query('COMMIT');
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
