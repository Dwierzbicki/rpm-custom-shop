import {randomUUID} from 'node:crypto';
import {getDbPool} from './db';
import {ensureDashboard} from './customer-dashboard';
import {DYNO_RUN_LIMIT,type GarageDynoInput} from './garage-dyno';
export async function mutateDynoRun(customerId:string,setupId:string,action:'create'|'delete',runId:string|null,input:GarageDynoInput|null){
 await ensureDashboard();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  const customer=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[customerId]);
  if(!customer.rowCount){await db.query('ROLLBACK');return 'inactive'}
  const setup=await db.query('SELECT s.id FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE v.customer_id=$1 AND s.id=$2 FOR UPDATE OF s',[customerId,setupId]);
  if(!setup.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(action==='delete'){
   const r=await db.query('DELETE FROM rpm_customer_dyno_runs WHERE setup_id=$1 AND id=$2',[setupId,runId]);
   if(!r.rowCount){await db.query('ROLLBACK');return 'missing'}
  }else{
   const count=await db.query('SELECT count(*)::int AS count FROM rpm_customer_dyno_runs WHERE setup_id=$1',[setupId]);
   if(count.rows[0].count>=DYNO_RUN_LIMIT){await db.query('ROLLBACK');return 'limit'}
   await db.query('INSERT INTO rpm_customer_dyno_runs(id,setup_id,data) VALUES($1,$2,$3::jsonb)',[randomUUID(),setupId,JSON.stringify(input)]);
  }
  await db.query('COMMIT');return 'ok';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
