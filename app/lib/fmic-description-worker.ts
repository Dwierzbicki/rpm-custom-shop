import {canRunFmicWorker,fmicWorkerMemoryBudget} from './fmic-worker-mode';
import {verifiedSupplierIdentitySql,publishLegacyWorkerDrafts} from './fmic-description-publication';
import {drainCachedDescriptions} from './fmic-description-local';
import {allCandidates} from './motolab-build-plan';
const builderPrioritySkus=[...new Set(Object.values(allCandidates).map(c=>c.sku))];
import {parseProductTechnical} from './fmic-technical';
import {getDbPool} from './db';
import {refreshSupplierDescription} from './fmic-description-refresh';
import {setupEnrichment,inspectProduct} from './fmic-enrichment';
let setup:Promise<unknown>|undefined;
export async function setupDescriptionQueue(){
 if(!setup)setup=(async()=>{await setupEnrichment();return getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_fmic_description_queue (
 sku text PRIMARY KEY REFERENCES rpm_fmic_catalog(sku) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'pending', detail text, updated_at timestamptz NOT NULL DEFAULT NOW()
 ); ALTER TABLE rpm_fmic_description_queue ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0; ALTER TABLE rpm_fmic_description_queue ADD COLUMN IF NOT EXISTS retry_after timestamptz; CREATE INDEX IF NOT EXISTS rpm_fmic_description_queue_status_idx ON rpm_fmic_description_queue(status,sku);
 CREATE TABLE IF NOT EXISTS rpm_fmic_description_control (
 id integer PRIMARY KEY CHECK(id=1), enabled boolean NOT NULL DEFAULT false, heartbeat timestamptz, last_error text, next_request_at timestamptz
 ); ALTER TABLE rpm_fmic_description_control ADD COLUMN IF NOT EXISTS manual_until timestamptz; INSERT INTO rpm_fmic_description_control(id) VALUES(1) ON CONFLICT DO NOTHING;
 UPDATE rpm_fmic_description_queue SET status='pending',retry_count=1,retry_after=NOW()+interval '2 minutes',updated_at=NOW() WHERE status='review' AND retry_count=0 AND detail LIKE 'TimeoutError:%';`)})().catch(e=>{setup=undefined;throw e});
 await setup;
}
export async function seedDescriptionQueue(){
 await setupDescriptionQueue();
 const result=await getDbPool().query("INSERT INTO rpm_fmic_description_queue(sku) SELECT c.sku FROM rpm_fmic_catalog c WHERE NOT EXISTS (SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku AND d.description<>'') ON CONFLICT DO NOTHING");
 return result.rowCount??0;
}
export async function assignDraft(sku:string,autoPublish=false){
 const db=getDbPool();
 const source=(await db.query("SELECT c.name,c.target_category,e.data->>'description' AS description FROM rpm_fmic_catalog c JOIN rpm_fmic_enrichment e ON e.sku=c.sku WHERE c.sku=$1",[sku])).rows[0];
 if(!source?.description?.trim())return false;
 const technical=parseProductTechnical(source.name,source.description.trim(),source.target_category??[],sku);
 const result=await db.query(`INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,technical,publication_origin)
 SELECT e.sku,trim(e.data->>'description'),left(COALESCE(e.data->>'brand',''),200),
 ($3::boolean AND ${verifiedSupplierIdentitySql}),$2::jsonb,CASE WHEN $3::boolean THEN 'supplier-worker' ELSE 'manual' END
 FROM rpm_fmic_enrichment e JOIN rpm_fmic_catalog c ON c.sku=e.sku
 WHERE e.sku=$1 AND NULLIF(trim(e.data->>'description'),'') IS NOT NULL AND c.name=$4
 AND c.target_category IS NOT DISTINCT FROM $5::text[] AND trim(e.data->>'description')=$6
 ON CONFLICT(sku) DO NOTHING RETURNING sku`,[sku,JSON.stringify(technical),autoPublish,source.name,source.target_category,source.description.trim()]);
 return !!result.rowCount;
}
/** Reuse already persisted source data. A failed/mismatched auto-publication stays reviewable. */
async function completeCachedDescription(client:import('pg').PoolClient,sku:string){
 await assignDraft(sku,true);
 const description=(await client.query("SELECT description,published,publication_origin FROM rpm_fmic_product_descriptions WHERE sku=$1",[sku])).rows[0];
 const hasDescription=!!description?.description?.trim();
 const needsReview=hasDescription&&!description.published&&description.publication_origin==='supplier-worker';
 const done=hasDescription&&!needsReview;
 await client.query("UPDATE rpm_fmic_description_queue SET status=$2,detail=$3,updated_at=NOW() WHERE sku=$1 AND status='pending'",[sku,done?'done':'review',done?null:needsReview?'Niezgodna tożsamość — opis wymaga weryfikacji':'Brak opisu lub istniejący pusty szkic']);
}
// Retry only transient network failures, never identity or content failures.
function isTransientDescriptionError(message:string){
 return /^(?:TimeoutError:|TypeError: fetch failed)|^Error: FMIC HTTP (?:500|502|504)\b/.test(message);
}
async function deferDescriptionFailure(client:import('pg').PoolClient,sku:string,message:string){
 await client.query("UPDATE rpm_fmic_description_queue SET retry_count=retry_count+1,status=CASE WHEN retry_count<2 THEN 'pending' ELSE 'review' END,retry_after=CASE WHEN retry_count=0 THEN NOW()+interval '2 minutes' WHEN retry_count=1 THEN NOW()+interval '5 minutes' ELSE NULL END,detail=$2,updated_at=NOW() WHERE sku=$1 AND status='pending'",[sku,message]);
}
const g=globalThis as typeof globalThis & {rpmDescriptionLoop?:boolean;rpmDescriptionStop?:boolean;rpmDescriptionTask?:Promise<void>};
export function startDescriptionWorker(){
 if(g.rpmDescriptionLoop||!canRunFmicWorker()||process.env.FMIC_ENRICHMENT_ALLOWED!=='1')return;
 g.rpmDescriptionLoop=true;
 g.rpmDescriptionStop=false;
 g.rpmDescriptionTask=(async()=>{
 while(!g.rpmDescriptionStop){
 let client:import('pg').PoolClient|undefined,locked=false;
 try{
 await setupDescriptionQueue();const db=getDbPool();
 const control=await db.query('SELECT enabled FROM rpm_fmic_description_control WHERE id=1 AND (manual_until IS NULL OR manual_until<=NOW())');
 if(control.rows[0]?.enabled&&process.memoryUsage().rss<fmicWorkerMemoryBudget()){
 client=await db.connect();
 const lock=await client.query('SELECT pg_try_advisory_lock(27391,3) AS acquired');locked=lock.rows[0].acquired;
 if(locked){
 const state=await client.query('SELECT enabled,(next_request_at IS NULL OR next_request_at<=NOW()) AS fetch_ready FROM rpm_fmic_description_control WHERE id=1 AND (manual_until IS NULL OR manual_until<=NOW())');
 if(state.rows[0]?.enabled){
 await client.query('UPDATE rpm_fmic_description_control SET heartbeat=NOW() WHERE id=1');
 // Local publication is independent of upstream request pacing.
 const published=await publishLegacyWorkerDrafts(client,10);
 if(published)console.info('FMIC verified legacy drafts published:',published);
 const local=await drainCachedDescriptions(client,sku=>completeCachedDescription(client!,sku),builderPrioritySkus,async()=>!g.rpmDescriptionStop&&process.memoryUsage().rss<fmicWorkerMemoryBudget()&&!!(await client!.query('SELECT enabled FROM rpm_fmic_description_control WHERE id=1 AND (manual_until IS NULL OR manual_until<=NOW())')).rows[0]?.enabled);
 if(local.some(result=>result.status==='rejected'))console.error('FMIC local description batch failed',local.filter(result=>result.status==='rejected').length);
 // A pause, manual reservation or other control change during local work must be respected.
 const fetchState=await client.query("SELECT enabled FROM rpm_fmic_description_control WHERE id=1 AND (manual_until IS NULL OR manual_until<=NOW()) AND (next_request_at IS NULL OR next_request_at<=NOW())");
 if(!g.rpmDescriptionStop&&fetchState.rows[0]?.enabled){
 const priorityRow=(await client.query("SELECT q.sku,EXISTS(SELECT 1 FROM rpm_fmic_enrichment e WHERE e.sku=q.sku) AS fetched,EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=q.sku) AS assigned FROM rpm_fmic_description_queue q WHERE q.status='pending' AND (q.retry_after IS NULL OR q.retry_after<=NOW()) AND q.sku=ANY($1::text[]) ORDER BY q.sku LIMIT 1",[builderPrioritySkus])).rows[0];
 const refresh=priorityRow?undefined:(await client.query("SELECT e.sku FROM rpm_fmic_enrichment e LEFT JOIN rpm_fmic_description_queue q ON q.sku=e.sku WHERE e.fetched_at<NOW()-interval '30 days' AND (q.updated_at IS NULL OR q.updated_at<NOW()-interval '1 day') ORDER BY e.fetched_at,e.sku LIMIT 1")).rows[0];
 if(refresh){
  await client.query("UPDATE rpm_fmic_description_control SET next_request_at=NOW()+interval '120 seconds' WHERE id=1");
  try{try{await refreshSupplierDescription(refresh.sku)}finally{await client.query("UPDATE rpm_fmic_description_control SET next_request_at=GREATEST(COALESCE(next_request_at,NOW()),NOW()+interval '120 seconds') WHERE id=1")}await client.query('UPDATE rpm_fmic_description_control SET heartbeat=NOW(),last_error=NULL WHERE id=1')}
  catch(e){const msg=String(e).slice(0,400);if(/HTTP (403|429|503)/.test(msg)){await client.query('UPDATE rpm_fmic_description_control SET enabled=false,last_error=$1 WHERE id=1',[msg])}else{await client.query("INSERT INTO rpm_fmic_description_queue(sku,status,detail,updated_at) VALUES($1,'review',$2,NOW()) ON CONFLICT(sku) DO UPDATE SET status='review',detail=EXCLUDED.detail,updated_at=NOW()",[refresh.sku,msg]);await client.query('UPDATE rpm_fmic_description_control SET last_error=$1 WHERE id=1',[msg])}}
 }else{
 const row=priorityRow??(await client.query("SELECT q.sku,EXISTS(SELECT 1 FROM rpm_fmic_enrichment e WHERE e.sku=q.sku) AS fetched,EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=q.sku) AS assigned FROM rpm_fmic_description_queue q WHERE status='pending' AND (q.retry_after IS NULL OR q.retry_after<=NOW()) ORDER BY sku LIMIT 1")).rows[0];
 if(!row)await client.query("UPDATE rpm_fmic_description_control SET next_request_at=NOW()+CASE WHEN EXISTS(SELECT 1 FROM rpm_fmic_description_queue WHERE status='pending') THEN interval '120 seconds' ELSE interval '1 hour' END WHERE id=1");
 else {
 try{
 if(!row.assigned){
 if(!row.fetched){
 await client.query("UPDATE rpm_fmic_description_control SET next_request_at=NOW()+interval '120 seconds' WHERE id=1");
 try{await inspectProduct(row.sku)}finally{await client.query("UPDATE rpm_fmic_description_control SET next_request_at=GREATEST(COALESCE(next_request_at,NOW()),NOW()+interval '120 seconds') WHERE id=1")}
 }
 }
 await completeCachedDescription(client,row.sku);
 await client.query('UPDATE rpm_fmic_description_control SET heartbeat=NOW(),last_error=NULL WHERE id=1');
 }catch(e){
 const msg=String(e).slice(0,400);
 if(/HTTP (403|429|503)/.test(msg)){await client.query('UPDATE rpm_fmic_description_control SET enabled=false,last_error=$1 WHERE id=1',[msg]);}
 else{if(isTransientDescriptionError(msg)){await deferDescriptionFailure(client,row.sku,msg)}else{await client.query("UPDATE rpm_fmic_description_queue SET status='review',detail=$2,updated_at=NOW() WHERE sku=$1",[row.sku,msg]);}await client.query('UPDATE rpm_fmic_description_control SET last_error=$1 WHERE id=1',[msg]);}
 }
 }
 }
 }
 }
 }
 }
 }catch(e){console.error('FMIC description worker',e)}
 finally{if(client){if(locked)await client.query('SELECT pg_advisory_unlock(27391,3)').catch(()=>{});client.release()}}
 if(!g.rpmDescriptionStop)await new Promise(r=>setTimeout(r,5000));
 }
 })().catch(e=>{console.error('FMIC description loop stopped',e)}).finally(()=>{g.rpmDescriptionLoop=false;g.rpmDescriptionTask=undefined});
}
export async function stopDescriptionWorker(){g.rpmDescriptionStop=true;await g.rpmDescriptionTask}

