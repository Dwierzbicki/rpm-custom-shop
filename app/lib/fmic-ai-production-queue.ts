import {getDbPool} from './db';
import {researchRequest,researchTier,writerModel,parseResearchResponse,researchArchive,writerRequest,parseWriterResponse,type ResearchProduct} from './fmic-ai-research-drafts';
import {researchReviewIssues} from './product-intelligence';
import {consumeResearchStream} from './fmic-ai-live';
// Standard list prices, USD. Estimates ignore caching discounts and reserve all permitted search calls.
export function estimatedResearchUsd(model:string,input:number,output:number,searchCalls:number){
 const mini=model===writerModel;
 return Math.max(0,input)*(mini?0.75:2.5)/1e6+Math.max(0,output)*(mini?4.5:15)/1e6+Math.max(0,searchCalls)*0.01;
}
export function productionDailyBudget(){const n=Number(process.env.RPM_AI_DAILY_BUDGET_USD??'2');return Number.isFinite(n)&&n>=0&&n<=1000?n:2}
export const productionBatchSizes=[10,20,50,100] as const;
export const productionMissing="NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku) AND NOT EXISTS(SELECT 1 FROM rpm_fmic_enrichment e WHERE e.sku=c.sku AND NULLIF(trim(e.data->>'description'),'') IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM rpm_fmic_ai_research_drafts a WHERE a.sku=c.sku)";
const eligible="c.available AND c.mapping_status IN ('exact','normalized','manual') AND cardinality(c.target_category)>=2 AND length(c.name) BETWEEN 5 AND 500 AND "+productionMissing;
const columns="c.sku,c.name,c.target_category,c.mapping_status,c.data->>'brand' AS brand,c.data->>'mpn' AS mpn,c.data->>'ean' AS ean";
let setupPromise:Promise<unknown>|undefined;
export async function setupProductionResearch(){
 if(!setupPromise)setupPromise=getDbPool().query("CREATE TABLE IF NOT EXISTS rpm_ai_production_runs(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,state text NOT NULL CHECK(state IN ('running','paused','done','cancelled')),created_at timestamptz NOT NULL DEFAULT NOW(),category text NOT NULL DEFAULT '',requested_count int NOT NULL CHECK(requested_count BETWEEN 1 AND 100),heartbeat timestamptz,last_error text); CREATE TABLE IF NOT EXISTS rpm_ai_production_items(run_id bigint NOT NULL REFERENCES rpm_ai_production_runs(id),sku text NOT NULL,state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','running','specs','review','rejected','failed','skipped','cancelled')),started_at timestamptz,finished_at timestamptz,PRIMARY KEY(run_id,sku)); ALTER TABLE rpm_ai_production_runs ADD COLUMN IF NOT EXISTS write_copy boolean NOT NULL DEFAULT false; ALTER TABLE rpm_ai_production_items ADD COLUMN IF NOT EXISTS writer_started_at timestamptz; ALTER TABLE rpm_ai_production_items ADD COLUMN IF NOT EXISTS writer_state text; ALTER TABLE rpm_ai_production_items ADD COLUMN IF NOT EXISTS research_model text; ALTER TABLE rpm_ai_production_items ADD COLUMN IF NOT EXISTS estimated_usd numeric(12,6); ALTER TABLE rpm_ai_production_items ADD COLUMN IF NOT EXISTS writer_estimated_usd numeric(12,6); CREATE INDEX IF NOT EXISTS rpm_ai_production_items_sku_idx ON rpm_ai_production_items(sku) WHERE started_at IS NOT NULL; CREATE INDEX IF NOT EXISTS rpm_ai_production_items_state_idx ON rpm_ai_production_items(run_id,state,sku); CREATE UNIQUE INDEX IF NOT EXISTS rpm_ai_production_one_open ON rpm_ai_production_runs((1)) WHERE state IN ('running','paused');").catch(e=>{setupPromise=undefined;throw e});
 await setupPromise;
}
export async function productionStatus(){
 await setupProductionResearch();const db=getDbPool();
 const run=(await db.query("SELECT id::text,state,category,requested_count,write_copy,created_at,heartbeat,last_error FROM rpm_ai_production_runs ORDER BY id DESC LIMIT 1")).rows[0]??null;
 const counts=run?(await db.query("SELECT state,count(*)::int AS n FROM rpm_ai_production_items WHERE run_id=$1 GROUP BY state",[run.id])).rows:[];
 const current=run?(await db.query("SELECT i.sku,i.writer_state,i.started_at,a.product->>'name' AS name,a.live,a.progress_at FROM rpm_ai_production_items i LEFT JOIN rpm_fmic_ai_research_drafts a ON a.sku=i.sku WHERE i.run_id=$1 AND i.state='running' LIMIT 1",[run.id])).rows[0]??null:null;
 const costs=(await db.query("SELECT COALESCE(sum(CASE WHEN started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN COALESCE(estimated_usd,0) ELSE 0 END+CASE WHEN writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN COALESCE(writer_estimated_usd,0) ELSE 0 END),0)::float8 AS today,count(*) FILTER(WHERE (started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AND estimated_usd IS NULL) OR (writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AND writer_estimated_usd IS NULL))::int AS untracked FROM rpm_ai_production_items WHERE started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' OR writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'")).rows[0];
 return {budget:{limit:productionDailyBudget(),today:costs.today,untracked:costs.untracked},run,current,counts:Object.fromEntries(counts.map(r=>[r.state,r.n])),configured:!!process.env.RPM_CATALOG_AI_KEY};
}
export async function enqueueProduction(count:number,category:string,writeCopy:boolean){
 if(!productionBatchSizes.some(n=>n===count)||typeof category!=='string'||category.length>120||typeof writeCopy!=='boolean')throw Error('Nieprawidłowa partia produkcyjna');
 if(!process.env.RPM_CATALOG_AI_KEY)throw Error('Brak klucza API');
 await setupProductionResearch();const c=await getDbPool().connect();
 try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(27391,13)');
  if((await c.query("SELECT 1 FROM rpm_ai_production_runs WHERE state IN ('running','paused') OR EXISTS(SELECT 1 FROM rpm_ai_production_items WHERE state='running')")).rowCount)throw Error('Najpierw zakończ lub anuluj poprzednią partię');
  const rows=(await c.query("SELECT c.sku FROM rpm_fmic_catalog c WHERE "+eligible+" AND ($1='' OR c.target_category[1]=$1) ORDER BY c.sku LIMIT $2",[category,count])).rows;
  if(!rows.length)throw Error('Brak kwalifikujących się produktów');
  const id=(await c.query("INSERT INTO rpm_ai_production_runs(state,category,requested_count,write_copy) VALUES('running',$1,$2,$3) RETURNING id::text",[category,rows.length,writeCopy])).rows[0].id;
  await c.query("INSERT INTO rpm_ai_production_items(run_id,sku) SELECT $1,unnest($2::text[])",[id,rows.map(r=>r.sku)]);
  await c.query('COMMIT');return {id,count:rows.length};
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
export async function controlProduction(action:string,id:string){
 if(!/^\d{1,18}$/.test(id)||!['pause','resume','cancel'].includes(action))throw Error('Nieprawidłowe polecenie');
 await setupProductionResearch();const c=await getDbPool().connect();
 try{
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(27391,13)');
  const state=action==='resume'?'running':action==='pause'?'paused':'cancelled';
  const expected=action==='resume'?['paused']:action==='pause'?['running']:['running','paused'];
  const r=await c.query("UPDATE rpm_ai_production_runs SET state=$2,last_error=CASE WHEN $2='running' THEN NULL ELSE last_error END WHERE id=$1 AND state=ANY($3::text[]) RETURNING id",[id,state,expected]);
  if(!r.rowCount)throw Error('Stan partii uległ zmianie');
  if(action==='cancel')await c.query("UPDATE rpm_ai_production_items SET state='cancelled',finished_at=NOW() WHERE run_id=$1 AND state='queued'",[id]);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK').catch(()=>{});throw e}finally{c.release()}
}
// The persistent run is the authorization to spend, not an open browser tab.
// Advisory lock prevents two server instances processing the same queue.
export async function productionResearchTick(shouldStop:()=>boolean=()=>false){
 if(shouldStop())return;
 const db=getDbPool();const ready=(await db.query("SELECT to_regclass('rpm_ai_production_runs') IS NOT NULL AS ready")).rows[0]?.ready;
 if(!ready)return;
 const work=(await db.query("SELECT EXISTS(SELECT 1 FROM rpm_ai_production_runs WHERE state='running') OR EXISTS(SELECT 1 FROM rpm_ai_production_items WHERE state='running') AS active")).rows[0]?.active;
 if(!work)return;
 const c=await db.connect();let locked=false;let job:{id:string;sku:string;product:ResearchProduct}|null=null;
 try{
  locked=(await c.query('SELECT pg_try_advisory_lock(27391,19) AS locked')).rows[0]?.locked;
  if(!locked)return;
  await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(27391,13)');
  // A previous worker may have died after a billable request. The session lock
  // ensures no live worker owns these rows. Never repeat an uncertain request.
  const interrupted=(await c.query("UPDATE rpm_ai_production_items SET state='failed',writer_state=CASE WHEN writer_state='running' THEN 'failed' ELSE writer_state END,finished_at=NOW() WHERE state='running' RETURNING run_id::text,sku")).rows;
  if(interrupted.length){
   await c.query("UPDATE rpm_fmic_ai_research_drafts SET phase='failed',diagnostic='Niepotwierdzony wynik po restarcie workera — brak ponowienia',progress_at=NOW() WHERE sku=ANY($1::text[]) AND phase='requested'",[interrupted.map(r=>r.sku)]);
   await c.query("UPDATE rpm_ai_production_runs SET state=CASE WHEN state='running' THEN 'paused' ELSE state END,last_error='Przerwane wywołanie — sprawdź wynik przed wznowieniem' WHERE id=ANY($1::bigint[])",[interrupted.map(r=>r.run_id)]);await c.query('COMMIT');return;
  }
  const run=(await c.query("SELECT id::text,write_copy FROM rpm_ai_production_runs WHERE state='running' ORDER BY id LIMIT 1 FOR UPDATE")).rows[0];
  if(!run){await c.query('COMMIT');return}
  await c.query("UPDATE rpm_ai_production_runs SET heartbeat=NOW() WHERE id=$1",[run.id]);
  if(!process.env.RPM_CATALOG_AI_KEY){await c.query("UPDATE rpm_ai_production_runs SET state='paused',last_error='Brak klucza API' WHERE id=$1",[run.id]);await c.query('COMMIT');return}
  const other=(await c.query("SELECT EXISTS(SELECT 1 FROM rpm_fmic_ai_research_drafts WHERE phase='requested' AND created_at>NOW()-interval '190 seconds') OR EXISTS(SELECT 1 FROM rpm_fmic_ai_writer_attempts WHERE state='requested' AND created_at>NOW()-interval '100 seconds') AS busy")).rows[0]?.busy;
  if(other){await c.query('COMMIT');return}
  if(shouldStop()){await c.query('COMMIT');return}
  const next=(await c.query("SELECT sku FROM rpm_ai_production_items WHERE run_id=$1 AND state='queued' ORDER BY sku LIMIT 1 FOR UPDATE",[run.id])).rows[0];
  if(!next){await c.query("UPDATE rpm_ai_production_runs SET state='done' WHERE id=$1",[run.id]);await c.query('COMMIT');return}
  const product=(await c.query<ResearchProduct>("SELECT "+columns+" FROM rpm_fmic_catalog c WHERE c.sku=$1 AND "+eligible,[next.sku])).rows[0];
  if(!product){await c.query("UPDATE rpm_ai_production_items SET state='skipped',finished_at=NOW() WHERE run_id=$1 AND sku=$2",[run.id,next.sku]);await c.query('COMMIT');return}
  const tier=researchTier(product);
  const reserve=tier.model===writerModel?0.10:0.25;
  const daily=(await c.query("SELECT COALESCE(sum(CASE WHEN started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN COALESCE(estimated_usd,0) ELSE 0 END+CASE WHEN writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN COALESCE(writer_estimated_usd,0) ELSE 0 END),0)::float8 AS used FROM rpm_ai_production_items WHERE started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' OR writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'")).rows[0]?.used??0;
  if(daily+reserve>productionDailyBudget()){await c.query("UPDATE rpm_ai_production_runs SET state='paused',last_error='Osiągnięto dzienny budżet szacunkowy AI (UTC)' WHERE id=$1",[run.id]);await c.query('COMMIT');return}
  const reserved=await c.query("INSERT INTO rpm_fmic_ai_research_drafts(sku,product,phase,live,progress_at) VALUES($1,$2::jsonb,'requested',jsonb_build_object('stage','connecting','searches',0,'characters',0,'message','Łączenie z OpenAI'),NOW()) ON CONFLICT DO NOTHING",[next.sku,JSON.stringify(product)]);
  if(!reserved.rowCount){await c.query("UPDATE rpm_ai_production_items SET state='skipped',finished_at=NOW() WHERE run_id=$1 AND sku=$2",[run.id,next.sku]);await c.query('COMMIT');return}
  await c.query("UPDATE rpm_ai_production_items SET state='running',started_at=NOW(),research_model=$3,estimated_usd=$4 WHERE run_id=$1 AND sku=$2",[run.id,next.sku,tier.model,reserve]);await c.query('COMMIT');
  job={id:run.id,sku:next.sku,product};
  try{
   const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.RPM_CATALOG_AI_KEY,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(150000),body:JSON.stringify({...researchRequest(product),stream:true})});
   if(!response.ok||!response.body)throw Error('HTTP '+response.status);
   const completed=await consumeResearchStream(response.body,async progress=>{await c.query("UPDATE rpm_fmic_ai_research_drafts SET live=$2::jsonb,progress_at=NOW() WHERE sku=$1 AND phase='requested'",[job!.sku,JSON.stringify(progress)]);await c.query("UPDATE rpm_ai_production_runs SET heartbeat=NOW() WHERE id=$1",[job!.id])});
   const archive=researchArchive(completed);const result=parseResearchResponse(completed);
   const incomplete=(completed as {status?:string}).status!=='completed';
   await c.query('BEGIN');
   await c.query("UPDATE rpm_fmic_ai_research_drafts SET phase=$2,description=$3,report=$4,sources=$5::jsonb,input_tokens=$6,output_tokens=$7,intelligence=$8::jsonb,intro=$9,technical=$10::jsonb,diagnostic=$11,archive=$12::jsonb,progress_at=NOW() WHERE sku=$1 AND phase='requested'",[job.sku,result.phase,result.description,result.report,JSON.stringify(result.sources),result.inputTokens,result.outputTokens,JSON.stringify(result.intelligence),result.intro,JSON.stringify(result.technical),result.diagnostic,JSON.stringify(archive)]);
   if(!incomplete&&result.inputTokens>0)await c.query("UPDATE rpm_ai_production_items SET estimated_usd=$3 WHERE run_id=$1 AND sku=$2",[job.id,job.sku,estimatedResearchUsd(tier.model,result.inputTokens,result.outputTokens,tier.maxCalls)]);
   await c.query('COMMIT');
   if(incomplete)throw Error('AI_INCOMPLETE');
   let phase=result.phase;
   // Research is durable before copywriting starts. One optional no-web call,
   // only for sourced, non-conflicting specifications and an active approved run.
   if(!shouldStop()&&run.write_copy&&phase==='specs'&&!researchReviewIssues(result.intelligence,result.report).length){
    await c.query('BEGIN');await c.query('SELECT pg_advisory_xact_lock(27391,13)');
    const permitted=(await c.query("SELECT state='running' AS running FROM rpm_ai_production_runs WHERE id=$1 FOR UPDATE",[job.id])).rows[0]?.running;
    const unchanged=(await c.query("SELECT 1 FROM rpm_fmic_catalog c JOIN rpm_fmic_ai_research_drafts a ON a.sku=c.sku WHERE c.sku=$1 AND c.available AND a.phase='specs' AND c.name=a.product->>'name' AND to_jsonb(c.target_category)=a.product->'target_category' AND c.mapping_status=a.product->>'mapping_status' AND COALESCE(c.data->>'brand','')=COALESCE(a.product->>'brand','') AND COALESCE(c.data->>'mpn','')=COALESCE(a.product->>'mpn','') AND COALESCE(c.data->>'ean','')=COALESCE(a.product->>'ean','') AND NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku)",[job.sku])).rowCount;
    const writerDaily=(await c.query("SELECT COALESCE(sum(CASE WHEN started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN COALESCE(estimated_usd,0) ELSE 0 END+CASE WHEN writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' THEN COALESCE(writer_estimated_usd,0) ELSE 0 END),0)::float8 AS used FROM rpm_ai_production_items WHERE started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' OR writer_started_at >= date_trunc('day',NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'")).rows[0]?.used??0;
    const writerBudget=writerDaily+0.02<=productionDailyBudget();
    const startWriter=permitted&&unchanged&&!shouldStop()&&writerBudget;
    if(permitted&&!writerBudget)await c.query("UPDATE rpm_ai_production_runs SET state='paused',last_error='Osiągnięto dzienny budżet szacunkowy AI; specyfikacja zachowana' WHERE id=$1",[job.id]);
    if(startWriter){
     await c.query("UPDATE rpm_ai_production_items SET writer_state='running',writer_started_at=NOW(),writer_estimated_usd=0.02 WHERE run_id=$1 AND sku=$2",[job.id,job.sku]);
     await c.query("UPDATE rpm_fmic_ai_research_drafts SET live=jsonb_build_object('stage','writing-copy','message','Pisanie opisu bez ponownego researchu'),progress_at=NOW() WHERE sku=$1",[job.sku]);
    }
    await c.query('COMMIT');
    if(startWriter){
     const copy=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+process.env.RPM_CATALOG_AI_KEY,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(60000),body:JSON.stringify(writerRequest(product,result.intelligence))});
     if(!copy.ok)throw Error('HTTP '+copy.status);
     const written=parseWriterResponse(await copy.json(),result.intelligence);
     await c.query('BEGIN');
     if(written.ok){
      const updated=await c.query("UPDATE rpm_fmic_ai_research_drafts SET phase='review',description=$2,intro=$3,technical=$4::jsonb,progress_at=NOW() WHERE sku=$1 AND phase='specs' AND intelligence=$5::jsonb AND NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=$1) RETURNING sku",[job.sku,written.description,written.intro,JSON.stringify(written.technical),JSON.stringify(result.intelligence)]);
      if(updated.rowCount)phase='review';
     }
     await c.query("UPDATE rpm_fmic_ai_research_drafts SET input_tokens=input_tokens+$2,output_tokens=output_tokens+$3,progress_at=NOW() WHERE sku=$1",[job.sku,written.inputTokens,written.outputTokens]);
     await c.query("UPDATE rpm_ai_production_items SET writer_state=$3,writer_estimated_usd=CASE WHEN $4>0 THEN $5 ELSE writer_estimated_usd END WHERE run_id=$1 AND sku=$2",[job.id,job.sku,phase==='review'?'review':'rejected',written.inputTokens,estimatedResearchUsd(writerModel,written.inputTokens,written.outputTokens,0)]);
     await c.query('COMMIT');
    }
   }
   await c.query('BEGIN');
   await c.query("UPDATE rpm_ai_production_items SET state=$3,finished_at=NOW() WHERE run_id=$1 AND sku=$2 AND state='running'",[job.id,job.sku,phase]);
   await c.query("UPDATE rpm_ai_production_runs SET state='done',heartbeat=NOW() WHERE id=$1 AND state='running' AND NOT EXISTS(SELECT 1 FROM rpm_ai_production_items WHERE run_id=$1 AND state IN ('queued','running'))",[job.id]);await c.query('COMMIT');
  }catch(e){
   await c.query('ROLLBACK').catch(()=>{});const message=e instanceof Error?e.message:'';
   const diagnostic=/^HTTP \d{3}$/.test(message)?'API '+message:'Niepotwierdzony wynik API lub błąd zapisu';
   await c.query('BEGIN');
   await c.query("UPDATE rpm_fmic_ai_research_drafts SET phase=CASE WHEN phase='requested' THEN 'failed' ELSE phase END,diagnostic=left(concat_ws(' · ',NULLIF(diagnostic,''),$2),4000),progress_at=NOW() WHERE sku=$1 AND phase IN ('requested','specs','rejected')",[job.sku,diagnostic]);
   await c.query("UPDATE rpm_ai_production_items SET state=CASE WHEN EXISTS(SELECT 1 FROM rpm_fmic_ai_research_drafts a WHERE a.sku=$2 AND a.phase IN ('specs','review')) THEN (SELECT a.phase FROM rpm_fmic_ai_research_drafts a WHERE a.sku=$2) ELSE 'failed' END,writer_state=CASE WHEN writer_state='running' THEN 'failed' ELSE writer_state END,finished_at=NOW() WHERE run_id=$1 AND sku=$2 AND state='running'",[job.id,job.sku]);
   await c.query("UPDATE rpm_ai_production_runs SET state=CASE WHEN state='running' THEN 'paused' ELSE state END,last_error=$2 WHERE id=$1",[job.id,diagnostic]);await c.query('COMMIT');
  }
 }catch(e){await c.query('ROLLBACK').catch(()=>{});console.error('[AI production queue] tick failed')}finally{if(locked)await c.query('SELECT pg_advisory_unlock(27391,19)').catch(()=>{});c.release()}
}
const g=globalThis as typeof globalThis&{rpmAiProductionLoop?:boolean};
export function startProductionResearchWorker(){
 if(g.rpmAiProductionLoop||process.env.NODE_ENV!=='production'||process.env.RPM_AI_WORKER_MODE==='external')return;
 g.rpmAiProductionLoop=true;
 void (async()=>{while(g.rpmAiProductionLoop){try{await productionResearchTick()}catch{console.error('[AI production queue] unavailable')}await new Promise(r=>setTimeout(r,5000))}})();
}
