import {randomUUID} from 'node:crypto';
import {getDbPool} from './db';
import {ensureDashboard} from './customer-dashboard';
import {VEHICLE_LIMIT,type VehicleInput} from './garage-vehicle';
export async function mutateVehicle(customerId:string,action:'create'|'update'|'delete',id:string|null,vehicle:VehicleInput|null){
 await ensureDashboard();
 const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  const owner=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND blocked_at IS NULL FOR UPDATE',[customerId]);
  if(!owner.rowCount){await db.query('ROLLBACK');return 'inactive'}
  if(action==='create'){
   const count=await db.query('SELECT count(*)::int AS count FROM rpm_customer_vehicles WHERE customer_id=$1',[customerId]);
   if(count.rows[0].count>=VEHICLE_LIMIT){await db.query('ROLLBACK');return 'limit'}
   await db.query('INSERT INTO rpm_customer_vehicles(id,customer_id,make,model,engine,year,current_power,target_power) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[randomUUID(),customerId,vehicle!.make,vehicle!.model,vehicle!.engine,vehicle!.year,vehicle!.currentPower,vehicle!.targetPower]);
  }else{
   const result=action==='delete'
    ?await db.query('DELETE FROM rpm_customer_vehicles WHERE customer_id=$1 AND id=$2',[customerId,id])
    :await db.query('UPDATE rpm_customer_vehicles SET make=$3,model=$4,engine=$5,year=$6,current_power=$7,target_power=$8 WHERE customer_id=$1 AND id=$2',[customerId,id,vehicle!.make,vehicle!.model,vehicle!.engine,vehicle!.year,vehicle!.currentPower,vehicle!.targetPower]);
   if(!result.rowCount){await db.query('ROLLBACK');return 'missing'}
  }
  await db.query('COMMIT');return 'ok';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
