import {getDbPool} from './db';
import {ensurePartnerJobs} from './partner-jobs-db';
import {canApproveReview,type ReviewTechnical,type ReviewFilters,type ReviewRow,type ReviewPermission} from './dyno-review';
export async function ensureDynoReviews(){await ensurePartnerJobs()}
// The private source is joined only on the admin API. No chart blob, vehicle or contact details in registry.
const projection=`d.job_id::text AS "jobId",d.state,d.technical,d.permission_at AS "permissionAt",d.permission_basis AS "permissionBasis",d.permission_ref AS "permissionRef",d.permission_version AS "permissionVersion",d.source_revision AS "sourceRevision",d.withdrawn_at AS "withdrawnAt",d.reviewed_at AS "reviewedAt",d.reason,(r.data->>'powerPs')::float8 AS "powerPs",(r.data->>'torqueNm')::float8 AS "torqueNm",r.data->>'basis' AS basis,(r.data->>'boostBar')::float8 AS "boostBar",(r.data->>'powerRpm')::int AS "powerRpm",(r.data->>'torqueRpm')::int AS "torqueRpm",(r.data->>'inconsistentPoints')::int AS "inconsistentPoints",r.chart IS NOT NULL AS "hasChart",COALESCE(jsonb_typeof(r.data->'measurement')='object',false) AS "hasCsv"`;
export async function listDynoReviews(f:ReviewFilters):Promise<{rows:ReviewRow[];hasMore:boolean}>{
 await ensureDynoReviews();
 const r=await getDbPool().query(`SELECT ${projection} FROM rpm_dyno_reviews d JOIN rpm_partner_results r ON r.job_id=d.job_id AND r.revision=d.source_revision WHERE ($1='' OR d.state=$1) AND ($2='' OR strpos(lower(d.technical->>'engine'),lower($2))>0) AND ($3='' OR strpos(lower(d.technical->>'turbo'),lower($3))>0) AND ($4='' OR strpos(lower(d.technical->>'fuel'),lower($4))>0) AND ($5='' OR r.data->>'basis'=$5) AND ($6::float8 IS NULL OR (d.technical->>'ar')::float8=$6) AND ($7::float8 IS NULL OR (r.data->>'powerPs')::float8 >= $7) AND ($8::float8 IS NULL OR (r.data->>'powerPs')::float8 <= $8) AND ($9::float8 IS NULL OR (r.data->>'torqueNm')::float8 >= $9) AND ($10::float8 IS NULL OR (r.data->>'torqueNm')::float8 <= $10) AND ($11::float8 IS NULL OR (r.data->>'boostBar')::float8 >= $11) AND ($12::float8 IS NULL OR (r.data->>'boostBar')::float8 <= $12) ORDER BY d.permission_at DESC,d.job_id DESC LIMIT 26 OFFSET $13`,[f.state,f.engine,f.turbo,f.fuel,f.basis,f.ar,f.minPower,f.maxPower,f.minTorque,f.maxTorque,f.minBoost,f.maxBoost,(f.page-1)*25]);
 return {rows:r.rows.slice(0,25),hasMore:r.rows.length>25};
}
export async function getDynoReview(jobId:string):Promise<ReviewRow|null>{
 await ensureDynoReviews();const r=await getDbPool().query(`SELECT ${projection} FROM rpm_dyno_reviews d JOIN rpm_partner_results r ON r.job_id=d.job_id AND r.revision=d.source_revision WHERE d.job_id=$1`,[jobId]);return r.rows[0]??null;
}
async function lockCatalogueOwner(db:import('pg').PoolClient,jobId:string){
 const j=await db.query('SELECT customer_id::text AS customer_id FROM rpm_partner_jobs WHERE id=$1',[jobId]);if(!j.rowCount)return false;
 const id=j.rows[0].customer_id;if(!id)return true;
 const customer=await db.query('SELECT id FROM rpm_native_customers WHERE id=$1 FOR UPDATE',[id]);if(!customer.rowCount)return false;
 const paused=await db.query('SELECT 1 FROM rpm_customer_dyno_preferences WHERE customer_id=$1',[id]);return !paused.rowCount;
}
export async function submitDynoReview(jobId:string,technical:ReviewTechnical,permission:ReviewPermission){
 await ensureDynoReviews();const db=await getDbPool().connect();
 try{await db.query('BEGIN');if(!await lockCatalogueOwner(db,jobId)){await db.query('ROLLBACK');return false}
 const job=await db.query("SELECT id FROM rpm_partner_jobs WHERE id=$1 AND status='completed' FOR UPDATE",[jobId]);if(!job.rowCount){await db.query('ROLLBACK');return false}
 const r=await db.query(`INSERT INTO rpm_dyno_reviews(job_id,setup_id,technical,source_revision,permission_basis,permission_ref,permission_version) SELECT j.id,j.setup_id,$2::jsonb,r.revision,$3,$4,$5 FROM rpm_partner_jobs j JOIN rpm_partner_results r ON r.job_id=j.id WHERE j.id=$1 AND j.status='completed' ON CONFLICT(job_id) DO UPDATE SET setup_id=EXCLUDED.setup_id,technical=EXCLUDED.technical,source_revision=EXCLUDED.source_revision,state='pending',permission_at=NOW(),permission_basis=EXCLUDED.permission_basis,permission_ref=EXCLUDED.permission_ref,permission_version=EXCLUDED.permission_version,reviewed_at=NULL,withdrawn_at=NULL,reason='' WHERE rpm_dyno_reviews.source_revision<>EXCLUDED.source_revision OR (rpm_dyno_reviews.permission_ref='' AND rpm_dyno_reviews.withdrawn_at IS NULL) RETURNING source_revision`,[jobId,JSON.stringify(technical),permission.basis,permission.ref,permission.version]);
 if(!r.rowCount){await db.query('ROLLBACK');return false}
 await db.query("INSERT INTO rpm_dyno_review_events(job_id,action,source_revision,details) VALUES($1,'submitted',$2,$3::jsonb)",[jobId,r.rows[0].source_revision,JSON.stringify(permission)]);await db.query('COMMIT');return true;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function decideDynoReview(jobId:string,decision:'approved'|'rejected',reason:string){
 await ensureDynoReviews();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  if(!await lockCatalogueOwner(db,jobId)){await db.query('ROLLBACK');return 'missing'}
  const r=await db.query(`SELECT ${projection} FROM rpm_dyno_reviews d JOIN rpm_partner_results r ON r.job_id=d.job_id AND r.revision=d.source_revision WHERE d.job_id=$1 AND d.state='pending' AND d.withdrawn_at IS NULL FOR UPDATE OF d`,[jobId]);
  if(!r.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(decision==='approved'&&(!canApproveReview(r.rows[0])||!r.rows[0].permissionRef||r.rows[0].permissionVersion!=='internal-technical-v1')){await db.query('ROLLBACK');return 'evidence'}
  await db.query('UPDATE rpm_dyno_reviews SET state=$2,reason=$3,reviewed_at=NOW() WHERE job_id=$1',[jobId,decision,reason]);
  await db.query("INSERT INTO rpm_dyno_review_events(job_id,action,source_revision,details) VALUES($1,$2,$3,$4::jsonb)",[jobId,decision,r.rows[0].sourceRevision,JSON.stringify({reason})]);
  await db.query('COMMIT');return 'ok';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function withdrawDynoReview(jobId:string,reason:string){
 await ensureDynoReviews();const db=await getDbPool().connect();try{await db.query('BEGIN');const r=await db.query("UPDATE rpm_dyno_reviews SET state='rejected',withdrawn_at=NOW(),reviewed_at=NOW(),reason=$2 WHERE job_id=$1 AND withdrawn_at IS NULL RETURNING source_revision",[jobId,reason]);if(!r.rowCount){await db.query('ROLLBACK');return false}await db.query("INSERT INTO rpm_dyno_review_events(job_id,action,source_revision,details) VALUES($1,'withdrawn',$2,$3::jsonb)",[jobId,r.rows[0].source_revision,JSON.stringify({reason})]);await db.query('COMMIT');return true}catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
