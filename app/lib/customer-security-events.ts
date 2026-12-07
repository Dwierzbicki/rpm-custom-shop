import {createHmac} from 'node:crypto';
import {getDbPool} from './db';
export const authActions=['register','reset','setup','login','logout','logout_all','unknown'] as const;
export type AuthAction=typeof authActions[number];
export const authReasons=['accepted','completed','invalid_origin','invalid_request','disabled','rate_limit','mailbox_limit','invalid_email','mail_unavailable','mail_failed','invalid_link','weak_password','password_mismatch','invalid_name','invalid_credentials','session_conflict','account_blocked','busy','internal_error'] as const;
export type AuthReason=typeof authReasons[number];
export const retentionDays=30;
export function eventOutcome(reason:AuthReason){return reason==='accepted'||reason==='completed'?'success':reason==='rate_limit'||reason==='mailbox_limit'||reason==='invalid_origin'||reason==='account_blocked'?'blocked':'failed'}
export function eventFingerprint(value:string,secret:string,scope:string){return secret.length>=32&&value?createHmac('sha256',secret).update(scope+'\0'+value).digest('hex').slice(0,24):''}
export function eventAction(value:unknown):AuthAction{return typeof value==='string'&&(authActions as readonly string[]).includes(value)?value as AuthAction:'unknown'}
let setup:Promise<unknown>|undefined;
export async function ensureSecurityEvents(){
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_customer_security_events(
 bucket timestamptz NOT NULL, action text NOT NULL, reason text NOT NULL, outcome text NOT NULL, mailbox text NOT NULL DEFAULT '', network text NOT NULL DEFAULT '', hits integer NOT NULL DEFAULT 1,
 PRIMARY KEY(bucket,action,reason,mailbox,network));
 CREATE INDEX IF NOT EXISTS rpm_customer_security_events_recent ON rpm_customer_security_events(bucket DESC)`);
 try{await setup}catch(e){setup=undefined;throw e}
}
export async function recordSecurityEvent(request:Request,action:AuthAction,reason:AuthReason,email:string|null=null){
 // Aggregate noisy probes, never store supplied passwords, tokens, raw email/IP, headers or payloads.
 try{
  if(!(authActions as readonly string[]).includes(action)||!(authReasons as readonly string[]).includes(reason))return;
  await ensureSecurityEvents();
  const secret=process.env.CUSTOMER_AUDIT_SECRET||process.env.CUSTOMER_SESSION_SECRET||process.env.ADMIN_SESSION_SECRET||'';
  const ip=(request.headers.get('x-forwarded-for')?.split(',').map(x=>x.trim()).filter(Boolean).at(-1)||'').slice(0,128);
  const mailbox=eventFingerprint(email??'',secret,'mailbox'),network=eventFingerprint(ip,secret,'network');
  await getDbPool().query(`INSERT INTO rpm_customer_security_events(bucket,action,reason,outcome,mailbox,network)
   VALUES(date_trunc('minute',NOW()),$1,$2,$3,$4,$5)
   ON CONFLICT(bucket,action,reason,mailbox,network) DO UPDATE SET hits=LEAST(rpm_customer_security_events.hits::bigint+1,2147483647)::int`,[action,reason,eventOutcome(reason),mailbox,network]);
  if(Math.random()<.05)await purgeSecurityEvents();
 }catch{console.warn('[customer-security] event persistence failed',{action,reason})}
}
export async function purgeSecurityEvents(){await ensureSecurityEvents();await getDbPool().query("DELETE FROM rpm_customer_security_events WHERE bucket<NOW()-($1::int*interval '1 day')",[retentionDays])}
