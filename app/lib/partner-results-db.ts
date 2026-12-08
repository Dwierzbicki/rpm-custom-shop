import {randomUUID} from 'node:crypto';
import {getDbPool} from './db';
import {ensurePartnerJobs} from './partner-jobs-db';
import {DYNO_RUN_LIMIT,type GarageDynoInput} from './garage-dyno';
import type {PartnerResult} from './partner-results';
export async function getPartnerResult(jobId:string):Promise<PartnerResult|null>{
 await ensurePartnerJobs();
 const r=await getDbPool().query('SELECT data AS run,created_at AS "createdAt",chart IS NOT NULL AS "hasChart",run_id IS NOT NULL AS shared,run_id::text AS "runId",revision FROM rpm_partner_results WHERE job_id=$1',[jobId]);
 return r.rows[0]??null;
}
export async function getPartnerChart(jobId:string,revision:number|null=null):Promise<Buffer|null>{
 await ensurePartnerJobs();const r=revision===null?await getDbPool().query('SELECT chart FROM rpm_partner_results WHERE job_id=$1',[jobId]):await getDbPool().query('SELECT chart FROM rpm_partner_result_history WHERE job_id=$1 AND revision=$2',[jobId,revision]);return r.rows[0]?.chart??null;
}
export async function listPartnerResultHistory(jobId:string){await ensurePartnerJobs();const r=await getDbPool().query(`SELECT revision,(data->>'powerPs')::float8 AS "powerPs",(data->>'torqueNm')::float8 AS "torqueNm",data->>'basis' AS basis,chart IS NOT NULL AS "hasChart",corrected_at AS "correctedAt",reason FROM rpm_partner_result_history WHERE job_id=$1 ORDER BY revision DESC`,[jobId]);return r.rows}
export async function savePartnerResult(jobId:string,run:GarageDynoInput,share:boolean,chart:Buffer|null,correction:{revision:number;reason:string;keepChart:boolean}|null=null){
 await ensurePartnerJobs();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  // Resolve first; lock customer then setup, then job (same order as garage deletion).
  const initial=await db.query('SELECT j.setup_id::text AS setup_id,v.customer_id::text AS customer_id FROM rpm_partner_jobs j LEFT JOIN rpm_customer_setups s ON s.id=j.setup_id LEFT JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE j.id=$1',[jobId]);
  if(!initial.rowCount){await db.query('ROLLBACK');return 'missing'}
  const {setup_id,customer_id}=initial.rows[0];
  if(share||correction&&setup_id&&customer_id){
   if(!setup_id||!customer_id){await db.query('ROLLBACK');return 'detached'}
   const owner=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 AND ($2::boolean=false OR blocked_at IS NULL) FOR UPDATE',[customer_id,share]);
   if(!owner.rowCount){await db.query('ROLLBACK');return 'detached'}
   const s=await db.query('SELECT s.id FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE s.id=$1 AND v.customer_id=$2 FOR UPDATE OF s',[setup_id,customer_id]);
   if(!s.rowCount){await db.query('ROLLBACK');return 'detached'}
  }
  const job=await db.query('SELECT setup_id::text AS setup_id,status FROM rpm_partner_jobs WHERE id=$1 FOR UPDATE',[jobId]);
  if(!job.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(!['sent','scheduled','completed'].includes(job.rows[0].status)){await db.query('ROLLBACK');return 'status'}
  if(share&&job.rows[0].setup_id!==setup_id){await db.query('ROLLBACK');return 'detached'}
  const existing=await db.query('SELECT 1 FROM rpm_partner_results WHERE job_id=$1',[jobId]);
  if(existing.rowCount&&!correction){await db.query('ROLLBACK');return 'exists'}
  if(correction){
   const old=await db.query('SELECT revision,run_id::text AS run_id FROM rpm_partner_results WHERE job_id=$1 FOR UPDATE',[jobId]);
   if(!old.rowCount||old.rows[0].revision!==correction.revision||job.rows[0].status!=='completed'||correction.revision>=10){await db.query('ROLLBACK');return 'conflict'}
   await db.query('INSERT INTO rpm_partner_result_history(job_id,revision,data,chart,created_at,reason) SELECT job_id,revision,data,chart,created_at,$2 FROM rpm_partner_results WHERE job_id=$1',[jobId,correction.reason]);
   if(old.rows[0].run_id)await db.query('DELETE FROM rpm_customer_dyno_runs WHERE id=$1 AND setup_id=$2',[old.rows[0].run_id,setup_id]);
   await db.query("UPDATE rpm_dyno_reviews SET state='rejected',reviewed_at=NOW(),reason='Wynik skorygowany – wymagana ponowna weryfikacja.' WHERE job_id=$1",[jobId]);
  }
  let runId:string|null=null;
  if(share){
   const count=await db.query('SELECT count(*)::int AS count FROM rpm_customer_dyno_runs WHERE setup_id=$1',[setup_id]);
   if(count.rows[0].count>=DYNO_RUN_LIMIT){await db.query('ROLLBACK');return 'limit'}
   runId=randomUUID();
   // Only trusted admin workflow adds provenance. Customer input normalizer cannot set it.
   await db.query('INSERT INTO rpm_customer_dyno_runs(id,setup_id,data) VALUES($1,$2,$3::jsonb)',[runId,setup_id,JSON.stringify({...run,provenance:'partner-reported'})]);
  }
  if(correction)await db.query('UPDATE rpm_partner_results SET run_id=$2,data=$3::jsonb,chart=CASE WHEN $5::boolean THEN COALESCE($4::bytea,chart) ELSE $4::bytea END,revision=revision+1,created_at=NOW() WHERE job_id=$1',[jobId,runId,JSON.stringify(run),chart,correction.keepChart]);
  else await db.query('INSERT INTO rpm_partner_results(job_id,run_id,data,chart) VALUES($1,$2,$3::jsonb,$4)',[jobId,runId,JSON.stringify(run),chart]);
  await db.query("UPDATE rpm_partner_jobs SET status='completed' WHERE id=$1",[jobId]);
  await db.query('INSERT INTO rpm_partner_job_events(job_id,action,previous,next,reason) VALUES($1,$2,$3,$4,$5)',[jobId,correction?'result_correction':'status',correction?String(correction.revision):job.rows[0].status,correction?String(correction.revision+1):'completed',correction?.reason??'Zapis wyniku pomiaru']);
  await db.query('COMMIT');return 'ok';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
