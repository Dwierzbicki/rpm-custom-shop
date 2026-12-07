import {getDbPool} from './db';
import {ensureDashboard} from './customer-dashboard';
import {setupFields} from './garage-setup';
import type {PartnerJob,PartnerJobInput,PartnerStatus} from './partner-jobs';
let setup:Promise<unknown>|undefined;
export async function ensurePartnerJobs(){
 await ensureDashboard();
 setup??=getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_partner_jobs(id bigserial PRIMARY KEY,setup_id uuid REFERENCES rpm_customer_setups(id) ON DELETE SET NULL,status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','ready','sent','scheduled','completed','cancelled')),data jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW()); CREATE INDEX IF NOT EXISTS rpm_partner_jobs_status ON rpm_partner_jobs(status,id DESC); CREATE TABLE IF NOT EXISTS rpm_partner_results(job_id bigint PRIMARY KEY REFERENCES rpm_partner_jobs(id) ON DELETE CASCADE,run_id uuid REFERENCES rpm_customer_dyno_runs(id) ON DELETE SET NULL,data jsonb NOT NULL,chart bytea CHECK(chart IS NULL OR octet_length(chart)<=2097152),created_at timestamptz NOT NULL DEFAULT NOW())`);
 try{await setup}catch(e){setup=undefined;throw e}
}
const row=(r:{id:string;setupId:string|null;status:PartnerStatus;createdAt:string;data:PartnerJobInput}):PartnerJob=>({...r.data,id:r.id,setupId:r.setupId,status:r.status,createdAt:r.createdAt});
const columns='id::text,setup_id::text AS "setupId",status,created_at AS "createdAt",data';
export async function listPartnerJobs(page:number,status:string){
 await ensurePartnerJobs();
 const r=await getDbPool().query('SELECT '+columns+' FROM rpm_partner_jobs WHERE ($1=\'\' OR status=$1) ORDER BY id DESC LIMIT 26 OFFSET $2',[status,(page-1)*25]);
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
 const r=await db.query('INSERT INTO rpm_partner_jobs(setup_id,data) SELECT $1::uuid,$2::jsonb WHERE $1::uuid IS NULL OR EXISTS(SELECT 1 FROM rpm_customer_setups WHERE id=$1::uuid) RETURNING '+columns,[setupId,JSON.stringify(input)]);
 return r.rowCount?row(r.rows[0]):null;
}
export async function updatePartnerJob(id:string,input:PartnerJobInput){
 await ensurePartnerJobs();const r=await getDbPool().query("UPDATE rpm_partner_jobs SET data=$2::jsonb WHERE id=$1 AND status IN ('draft','ready') AND NOT EXISTS(SELECT 1 FROM rpm_partner_results WHERE job_id=$1) RETURNING "+columns,[id,JSON.stringify(input)]);return r.rowCount?row(r.rows[0]):null;
}
export async function setPartnerJobStatus(id:string,status:PartnerStatus){
 await ensurePartnerJobs();const r=await getDbPool().query('UPDATE rpm_partner_jobs SET status=$2 WHERE id=$1 RETURNING '+columns,[id,status]);return r.rowCount?row(r.rows[0]):null;
}
export async function deletePartnerJob(id:string){
 await ensurePartnerJobs();const r=await getDbPool().query('DELETE FROM rpm_partner_jobs WHERE id=$1',[id]);return !!r.rowCount;
}
