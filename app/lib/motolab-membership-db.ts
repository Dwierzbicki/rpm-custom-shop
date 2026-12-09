import {getDbPool} from './db';
import {ensureNativeAccounts} from './native-customer-db';
import {parseMotoLabGrant,type MotoLabGrantInput,type MotoLabMembership,type MotoLabGrantEvent} from './motolab-membership';
import type {PoolClient} from 'pg';
const latestSql=`SELECT c.blocked_at,g.id::text AS version,g.action,g.expires_at AS "expiresAt",g.created_at AS "changedAt",COALESCE(g.expires_at<=clock_timestamp(),false) AS expired
 FROM rpm_native_customers c LEFT JOIN LATERAL (SELECT id,action,expires_at,created_at FROM rpm_motolab_grants WHERE customer_id=c.id ORDER BY id DESC LIMIT 1) g ON true WHERE c.id=$1`;
type Row={blocked_at:Date|null;version:string|null;action:'extend'|'revoke'|null;expiresAt:Date|null;changedAt:Date|null;expired:boolean};
function membership(row:Row):MotoLabMembership{
 const status=!row.action?'inactive':row.action==='revoke'?'revoked':row.expired?'expired':'active';
 return {status,expiresAt:row.expiresAt?.toISOString()??null,changedAt:row.changedAt?.toISOString()??null,version:row.version};
}
export async function readMotoLabMembership(customerId:string):Promise<MotoLabMembership|null>{
 await ensureNativeAccounts();
 const r=await getDbPool().query<Row>(latestSql,[customerId]);
 return r.rows[0]&&!r.rows[0].blocked_at?membership(r.rows[0]):null;
}
export async function readAdminMotoLabMembership(customerId:string){
 await ensureNativeAccounts();
 const db=getDbPool(),r=await db.query<Row>(latestSql,[customerId]);if(!r.rows[0])return null;
 const history=await db.query<{version:string;action:'extend'|'revoke';days:number;expiresAt:Date|null;changedAt:Date}>(`SELECT id::text AS version,action,days,expires_at AS "expiresAt",created_at AS "changedAt" FROM rpm_motolab_grants WHERE customer_id=$1 ORDER BY id DESC LIMIT 25`,[customerId]);
 const events:MotoLabGrantEvent[]=history.rows.map(e=>({...e,expiresAt:e.expiresAt?.toISOString()??null,changedAt:e.changedAt.toISOString()}));
 return {membership:membership(r.rows[0]),blocked:!!r.rows[0].blocked_at,events};
}
export async function grantMotoLabMembership(input:MotoLabGrantInput):Promise<'saved'|'conflict'|'missing'|'blocked'>{
 const grant=parseMotoLabGrant(input);if(!grant)throw Error('Invalid MotoLab grant');
 await ensureNativeAccounts();const db:PoolClient=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  const owner=await db.query<{blocked_at:Date|null}>('SELECT blocked_at FROM rpm_native_customers WHERE id=$1 FOR UPDATE',[grant.customerId]);
  if(!owner.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(owner.rows[0].blocked_at&&grant.action==='extend'){await db.query('ROLLBACK');return 'blocked'}
  const current=await db.query<{version:string;expires_at:Date|null}>('SELECT id::text AS version,expires_at FROM rpm_motolab_grants WHERE customer_id=$1 ORDER BY id DESC LIMIT 1',[grant.customerId]);
  if((current.rows[0]?.version??null)!==grant.expectedVersion){await db.query('ROLLBACK');return 'conflict'}
  // Never discard remaining access when extending. Start at the later of current expiry and database clock.
  // Revocation ends access without deleting projects or historical records.
  await db.query(`WITH stamp AS (SELECT clock_timestamp() AS ts) INSERT INTO rpm_motolab_grants(customer_id,action,days,expires_at,created_at)
   SELECT $1,$2,$3,CASE WHEN $2='revoke' THEN NULL ELSE GREATEST(ts,COALESCE($4::timestamptz,ts))+$3::int*interval '24 hours' END,ts FROM stamp`,[grant.customerId,grant.action,grant.days,current.rows[0]?.expires_at??null]);
  await db.query('COMMIT');return 'saved';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
