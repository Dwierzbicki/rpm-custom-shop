import {getDbPool} from './db';
import {ensurePartnerJobs} from './partner-jobs-db';
import {canApproveReview,type ReviewTechnical,type ReviewFilters,type ReviewRow} from './dyno-review';
export async function ensureDynoReviews(){await ensurePartnerJobs()}
// The private source is joined only on the admin API. No chart blob, vehicle or contact details in registry.
const projection=`d.job_id::text AS "jobId",d.state,d.technical,d.permission_at AS "permissionAt",d.reviewed_at AS "reviewedAt",d.reason,(r.data->>'powerPs')::float8 AS "powerPs",(r.data->>'torqueNm')::float8 AS "torqueNm",r.data->>'basis' AS basis,(r.data->>'boostBar')::float8 AS "boostBar",(r.data->>'powerRpm')::int AS "powerRpm",(r.data->>'torqueRpm')::int AS "torqueRpm",(r.data->>'inconsistentPoints')::int AS "inconsistentPoints",r.chart IS NOT NULL AS "hasChart",COALESCE(jsonb_typeof(r.data->'measurement')='object',false) AS "hasCsv"`;
export async function listDynoReviews(f:ReviewFilters):Promise<{rows:ReviewRow[];hasMore:boolean}>{
 await ensureDynoReviews();
 const r=await getDbPool().query(`SELECT ${projection} FROM rpm_dyno_reviews d JOIN rpm_partner_results r ON r.job_id=d.job_id AND r.revision=d.source_revision WHERE ($1='' OR d.state=$1) AND ($2='' OR strpos(lower(d.technical->>'engine'),lower($2))>0) AND ($3='' OR strpos(lower(d.technical->>'turbo'),lower($3))>0) AND ($4='' OR strpos(lower(d.technical->>'fuel'),lower($4))>0) AND ($5='' OR r.data->>'basis'=$5) AND ($6::float8 IS NULL OR (d.technical->>'ar')::float8=$6) AND ($7::float8 IS NULL OR (r.data->>'powerPs')::float8 >= $7) AND ($8::float8 IS NULL OR (r.data->>'powerPs')::float8 <= $8) AND ($9::float8 IS NULL OR (r.data->>'torqueNm')::float8 >= $9) AND ($10::float8 IS NULL OR (r.data->>'torqueNm')::float8 <= $10) AND ($11::float8 IS NULL OR (r.data->>'boostBar')::float8 >= $11) AND ($12::float8 IS NULL OR (r.data->>'boostBar')::float8 <= $12) ORDER BY d.permission_at DESC,d.job_id DESC LIMIT 26 OFFSET $13`,[f.state,f.engine,f.turbo,f.fuel,f.basis,f.ar,f.minPower,f.maxPower,f.minTorque,f.maxTorque,f.minBoost,f.maxBoost,(f.page-1)*25]);
 return {rows:r.rows.slice(0,25),hasMore:r.rows.length>25};
}
export async function getDynoReview(jobId:string):Promise<ReviewRow|null>{
 await ensureDynoReviews();const r=await getDbPool().query(`SELECT ${projection} FROM rpm_dyno_reviews d JOIN rpm_partner_results r ON r.job_id=d.job_id AND r.revision=d.source_revision WHERE d.job_id=$1`,[jobId]);return r.rows[0]??null;
}
export async function submitDynoReview(jobId:string,technical:ReviewTechnical){
 await ensureDynoReviews();
 const r=await getDbPool().query(`INSERT INTO rpm_dyno_reviews(job_id,setup_id,technical,source_revision) SELECT j.id,j.setup_id,$2::jsonb,r.revision FROM rpm_partner_jobs j JOIN rpm_partner_results r ON r.job_id=j.id WHERE j.id=$1 AND j.status='completed' ON CONFLICT(job_id) DO UPDATE SET setup_id=EXCLUDED.setup_id,technical=EXCLUDED.technical,source_revision=EXCLUDED.source_revision,state='pending',permission_at=NOW(),reviewed_at=NULL,reason='' WHERE rpm_dyno_reviews.source_revision<>EXCLUDED.source_revision RETURNING job_id`,[jobId,JSON.stringify(technical)]);
 return !!r.rowCount;
}
export async function decideDynoReview(jobId:string,decision:'approved'|'rejected',reason:string){
 await ensureDynoReviews();const db=await getDbPool().connect();
 try{
  await db.query('BEGIN');
  const r=await db.query(`SELECT ${projection} FROM rpm_dyno_reviews d JOIN rpm_partner_results r ON r.job_id=d.job_id AND r.revision=d.source_revision WHERE d.job_id=$1 AND d.state='pending' FOR UPDATE OF d`,[jobId]);
  if(!r.rowCount){await db.query('ROLLBACK');return 'missing'}
  if(decision==='approved'&&!canApproveReview(r.rows[0])){await db.query('ROLLBACK');return 'evidence'}
  await db.query('UPDATE rpm_dyno_reviews SET state=$2,reason=$3,reviewed_at=NOW() WHERE job_id=$1',[jobId,decision,reason]);
  await db.query('COMMIT');return 'ok';
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
export async function withdrawDynoReview(jobId:string){
 await ensureDynoReviews();const r=await getDbPool().query('DELETE FROM rpm_dyno_reviews WHERE job_id=$1',[jobId]);return !!r.rowCount;
}
