import {randomUUID} from 'node:crypto';
import {getDbPool} from './db';
import {ensureDashboard} from './customer-dashboard';
import {SETUP_LIMIT,type SetupInput} from './garage-setup';
export async function mutateSetup(customerId:string,vehicleId:string,action:'create'|'delete',setupId:string|null,input:SetupInput|null){
 await ensureDashboard();
 const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  const customer=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[customerId]);
  if(!customer.rowCount){await db.query('ROLLBACK');return 'inactive'}
  const vehicle=await db.query('SELECT next_setup_version FROM rpm_customer_vehicles WHERE customer_id=$1 AND id=$2 FOR UPDATE',[customerId,vehicleId]);
  if(!vehicle.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(action==='delete'){
   const r=await db.query('DELETE FROM rpm_customer_setups WHERE vehicle_id=$1 AND id=$2',[vehicleId,setupId]);
   if(!r.rowCount){await db.query('ROLLBACK');return 'missing'}
  }else{
   const count=await db.query('SELECT count(*)::int AS count FROM rpm_customer_setups WHERE vehicle_id=$1',[vehicleId]);
   if(count.rows[0].count>=SETUP_LIMIT){await db.query('ROLLBACK');return 'limit'}
   const x=input!;
   const selected=x.partKeys.length?await db.query(`SELECT item_key AS key,item->>'sku' AS sku,item->>'name' AS name,(item->>'qty')::int AS qty,COALESCE(item->'options','{}'::jsonb) AS options,COALESCE((item->>'supplier')::boolean,false) AS supplier FROM rpm_customer_garage WHERE customer_id=$1 AND item_key=ANY($2::text[]) ORDER BY item_key`,[customerId,x.partKeys]):{rows:[]};
   if(selected.rows.length!==x.partKeys.length){await db.query('ROLLBACK');return 'parts'}
   const version=vehicle.rows[0].next_setup_version;
   await db.query('INSERT INTO rpm_customer_setups(id,vehicle_id,version,title,fields,boost_bar,compression_ratio,parts) VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8::jsonb)',[randomUUID(),vehicleId,version,x.title,JSON.stringify(x.fields),x.boostBar,x.compressionRatio,JSON.stringify(selected.rows)]);
   await db.query('UPDATE rpm_customer_vehicles SET next_setup_version=next_setup_version+1 WHERE customer_id=$1 AND id=$2',[customerId,vehicleId]);
  }
  await db.query('COMMIT');return 'ok';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
