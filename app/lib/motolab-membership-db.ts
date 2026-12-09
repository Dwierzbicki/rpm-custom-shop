import {getDbPool} from './db';
import {ensureNativeAccounts} from './native-customer-db';
import {parseMotoLabGrant,type MotoLabGrantInput,type MotoLabMembership,type MotoLabGrantEvent,type MotoLabPlan} from './motolab-membership';
import type {PoolClient} from 'pg';
const latestSql=`SELECT c.blocked_at,g.id::text AS version,g.plan,g.expires_at AS "expiresAt",g.created_at AS "changedAt",COALESCE(g.expires_at<=clock_timestamp(),false) AS expired
 FROM rpm_native_customers c LEFT JOIN LATERAL (SELECT id,plan,expires_at,created_at FROM rpm_motolab_grants WHERE customer_id=c.id ORDER BY id DESC LIMIT 1) g ON true WHERE c.id=$1`;
type Row={blocked_at:Date|null;version:string|null;plan:MotoLabPlan|null;expiresAt:Date|null;changedAt:Date|null;expired:boolean};
function membership(row:Row):MotoLabMembership{
 const plan=row.plan??'free';
 return {plan,effectivePlan:row.expired?'free':plan,expiresAt:row.expiresAt?.toISOString()??null,changedAt:row.changedAt?.toISOString()??null,version:row.version,expired:row.expired};
}
export async function readMotoLabMembership(customerId:string):Promise<MotoLabMembership|null>{
 await ensureNativeAccounts();
 const r=await getDbPool().query<Row>(latestSql,[customerId]);
 return r.rows[0]&&!r.rows[0].blocked_at?membership(r.rows[0]):null;
}
export async function readAdminMotoLabMembership(customerId:string){
 await ensureNativeAccounts();
 const db=getDbPool(),r=await db.query<Row>(latestSql,[customerId]);if(!r.rows[0])return null;
 const history=await db.query<{version:string;plan:MotoLabPlan;expiresAt:Date|null;changedAt:Date}>(`SELECT id::text AS version,plan,expires_at AS "expiresAt",created_at AS "changedAt" FROM rpm_motolab_grants WHERE customer_id=$1 ORDER BY id DESC LIMIT 25`,[customerId]);
 const events:MotoLabGrantEvent[]=history.rows.map(e=>({...e,expiresAt:e.expiresAt?.toISOString()??null,changedAt:e.changedAt.toISOString()}));
 return {membership:membership(r.rows[0]),blocked:!!r.rows[0].blocked_at,events};
}
export async function grantMotoLabMembership(input:MotoLabGrantInput):Promise<'saved'|'conflict'|'missing'|'blocked'>{
 const grant=parseMotoLabGrant(input);if(!grant)throw Error('Invalid MotoLab grant');
 await ensureNativeAccounts();const db:PoolClient=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  // The account row serializes grants with other grants and account blocking/deletion.
  const owner=await db.query<{blocked_at:Date|null}>('SELECT blocked_at FROM rpm_native_customers WHERE id=$1 FOR UPDATE',[grant.customerId]);
  if(!owner.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(owner.rows[0].blocked_at&&grant.plan!=='free'){await db.query('ROLLBACK');return 'blocked'}
  const current=await db.query<{version:string}>('SELECT id::text AS version FROM rpm_motolab_grants WHERE customer_id=$1 ORDER BY id DESC LIMIT 1',[grant.customerId]);
  if((current.rows[0]?.version??null)!==grant.expectedVersion){await db.query('ROLLBACK');return 'conflict'}
  // One event is both the authoritative current record and the audit history.
  // Expiry is calculated by PostgreSQL, not the browser; no billing or automatic renewal.
  await db.query(`WITH stamp AS (SELECT clock_timestamp() AS ts) INSERT INTO rpm_motolab_grants(customer_id,plan,expires_at,created_at)
   SELECT $1,$2,CASE WHEN $2='free' THEN NULL ELSE ts+$3::int*interval '24 hours' END,ts FROM stamp`,[grant.customerId,grant.plan,grant.days]);
  await db.query('COMMIT');return 'saved';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
