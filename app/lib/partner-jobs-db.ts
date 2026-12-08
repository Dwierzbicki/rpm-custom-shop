import {getDbPool} from './db';
import {ensureDashboard} from './customer-dashboard';
import {setupFields} from './garage-setup';
import {nextPartnerStatuses,type PartnerJob,type PartnerJobInput,type PartnerStatus} from './partner-jobs';
export async function ensurePartnerJobs(){await ensureDashboard()}
const row=(r:{id:string;setupId:string|null;status:PartnerStatus;createdAt:string;data:PartnerJobInput}):PartnerJob=>({...r.data,id:r.id,setupId:r.setupId,status:r.status,createdAt:r.createdAt});
const columns='id::text,setup_id::text AS "setupId",status,created_at AS "createdAt",data';
export async function listPartnerJobs(page:number,status:string,customerId:string|null=null){
 await ensurePartnerJobs();
 const r=await getDbPool().query('SELECT '+columns+' FROM rpm_partner_jobs WHERE ($1=\'\' OR status=$1) AND ($3::bigint IS NULL OR customer_id=$3) ORDER BY id DESC LIMIT 26 OFFSET $2',[status,(page-1)*25,customerId]);
 return {jobs:r.rows.slice(0,25).map(row),hasMore:r.rows.length>25};
}
export async function getPartnerJob(id:string){
 await ensurePartnerJobs();const r=await getDbPool().query('SELECT '+columns+' FROM rpm_partner_jobs WHERE id=$1',[id]);return r.rowCount?row(r.rows[0]):null;
}
export async function partnerSetupPreview(id:string){
 await ensureDashboard();
 const r=await getDbPool().query(`SELECT v.make,v.model,v.year,v.target_power,s.version,s.title,s.fields,s.boost_bar::float8,s.compression_ratio::float8,s.parts FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE s.id=$1`,[id]);
 const s=r.rows[0];if(!s)return null;
 const parts=Array.isArray(s.parts)?s.parts as {name:string;sku:string;qty:number;options:Record<string,string>}[]:[];
 const technical=[...setupFields.filter(([k])=>k!=='engine'&&s.fields[k]).map(([k,label])=>label+': '+s.fields[k]),s.boost_bar===null?'':'Doładowanie konfiguracji: '+s.boost_bar+' bar',s.compression_ratio===null?'':'Stopień sprężania: '+s.compression_ratio+':1',...parts.map(p=>'Część: '+p.name+' / '+p.sku+' × '+p.qty+Object.entries(p.options??{}).map(([k,v])=>' · '+k+': '+v).join(''))].filter(Boolean).join('\n');
 return {vehicle:[s.make,s.model,s.year].filter(Boolean).join(' '),engine:s.fields.engine,setupVersion:'V'+s.version+' · '+s.title,technical:technical.length>5000?technical.slice(0,4960)+'\n[Opis skrócony — sprawdź konfigurację]':technical,targetPower:s.target_power&&s.target_power<=3000?s.target_power:null};
}
export async function createPartnerJob(input:PartnerJobInput,setupId:string|null){
 await ensurePartnerJobs();const db=getDbPool();
 const r=await db.query('INSERT INTO rpm_partner_jobs(setup_id,customer_id,data) SELECT $1::uuid,(SELECT v.customer_id FROM rpm_customer_setups s JOIN rpm_customer_vehicles v ON v.id=s.vehicle_id WHERE s.id=$1::uuid),$2::jsonb WHERE $1::uuid IS NULL OR EXISTS(SELECT 1 FROM rpm_customer_setups WHERE id=$1::uuid) RETURNING '+columns,[setupId,JSON.stringify(input)]);
 return r.rowCount?row(r.rows[0]):null;
}
export async function updatePartnerJob(id:string,input:PartnerJobInput){
 await ensurePartnerJobs();const r=await getDbPool().query("UPDATE rpm_partner_jobs SET data=$2::jsonb WHERE id=$1 AND status IN ('draft','ready') AND NOT EXISTS(SELECT 1 FROM rpm_partner_results WHERE job_id=$1) RETURNING "+columns,[id,JSON.stringify(input)]);return r.rowCount?row(r.rows[0]):null;
}
export async function setPartnerJobStatus(id:string,status:PartnerStatus,expected:PartnerStatus,reason:string){
 await ensurePartnerJobs();const db=await getDbPool().connect();
 try{await db.query('BEGIN');const r=await db.query('SELECT '+columns+' FROM rpm_partner_jobs WHERE id=$1 FOR UPDATE',[id]);if(!r.rowCount){await db.query('ROLLBACK');return null}const job=row(r.rows[0]);
 if(job.status!==expected||!nextPartnerStatuses(job.status,job.service).includes(status)||(status==='scheduled'&&!job.appointment)||(status==='cancelled'&&!reason.trim())){await db.query('ROLLBACK');return null}
 const saved=await db.query('UPDATE rpm_partner_jobs SET status=$2 WHERE id=$1 RETURNING '+columns,[id,status]);await db.query('INSERT INTO rpm_partner_job_events(job_id,action,previous,next,reason) VALUES($1,$2,$3,$4,$5)',[id,'status',expected,status,reason]);await db.query('COMMIT');return row(saved.rows[0]);
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function setPartnerAppointment(id:string,appointment:string|null,expected:PartnerStatus){
 await ensurePartnerJobs();const db=await getDbPool().connect();try{await db.query('BEGIN');const r=await db.query('SELECT '+columns+' FROM rpm_partner_jobs WHERE id=$1 FOR UPDATE',[id]);if(!r.rowCount){await db.query('ROLLBACK');return null}const job=row(r.rows[0]);if(job.status!==expected||!['sent','scheduled'].includes(job.status)||job.status==='scheduled'&&!appointment){await db.query('ROLLBACK');return null}const saved=await db.query("UPDATE rpm_partner_jobs SET data=jsonb_set(data,'{appointment}',COALESCE(to_jsonb($2::text),'null'::jsonb)) WHERE id=$1 RETURNING "+columns,[id,appointment]);await db.query('INSERT INTO rpm_partner_job_events(job_id,action,previous,next) VALUES($1,$2,$3,$4)',[id,'appointment',job.appointment,appointment]);await db.query('COMMIT');return row(saved.rows[0]);}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function listPartnerEvents(id:string){await ensurePartnerJobs();const r=await getDbPool().query('SELECT action,previous,next,reason,created_at AS "createdAt" FROM rpm_partner_job_events WHERE job_id=$1 ORDER BY id DESC LIMIT 100',[id]);return r.rows}
export async function deletePartnerJob(id:string){
 await ensurePartnerJobs();const r=await getDbPool().query('DELETE FROM rpm_partner_jobs WHERE id=$1 AND status IN (\'draft\',\'ready\') AND NOT EXISTS(SELECT 1 FROM rpm_partner_results WHERE job_id=$1)',[id]);return !!r.rowCount;
}
