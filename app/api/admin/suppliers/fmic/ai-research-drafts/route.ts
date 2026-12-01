import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {setupEnrichment} from '../../../../../lib/fmic-enrichment';
import {researchLimit,researchModel,researchRequest,parseResearchResponse,researchArchive,recoverSavedResearch,writerLimit,writerRequest,parseWriterResponse,type ResearchProduct} from '../../../../../lib/fmic-ai-research-drafts';
import {setupProductionResearch,productionStatus,enqueueProduction,controlProduction} from '../../../../../lib/fmic-ai-production-queue';
import {consumeResearchStream} from '../../../../../lib/fmic-ai-live';
import {parseIntelligence,intelligenceCount,researchReviewIssues} from '../../../../../lib/product-intelligence';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=180;
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const cols="c.sku,c.name,c.target_category,c.mapping_status,c.data->>'brand' AS brand,c.data->>'mpn' AS mpn,c.data->>'ean' AS ean";
const missing="NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku) AND NOT EXISTS(SELECT 1 FROM rpm_fmic_enrichment e WHERE e.sku=c.sku AND NULLIF(trim(e.data->>'description'),'') IS NOT NULL)";
let setupPromise:Promise<unknown>|undefined;
async function setup(){if(!setupPromise)setupPromise=(async()=>{await setupEnrichment();return getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_fmic_ai_research_drafts (
 sku text PRIMARY KEY,product jsonb NOT NULL,phase text NOT NULL,description text NOT NULL DEFAULT '',report text NOT NULL DEFAULT '',sources jsonb NOT NULL DEFAULT '[]',input_tokens integer NOT NULL DEFAULT 0,output_tokens integer NOT NULL DEFAULT 0,created_at timestamptz NOT NULL DEFAULT NOW()
 ); ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS intelligence jsonb; ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS intro text; ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS technical jsonb; ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS live jsonb; ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS progress_at timestamptz; ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS diagnostic text NOT NULL DEFAULT ''; ALTER TABLE rpm_fmic_ai_research_drafts ADD COLUMN IF NOT EXISTS archive jsonb; CREATE TABLE IF NOT EXISTS rpm_fmic_ai_research_control(id integer PRIMARY KEY CHECK(id=1),attempt_limit integer NOT NULL CHECK(attempt_limit IN (10,15))); INSERT INTO rpm_fmic_ai_research_control(id,attempt_limit) VALUES(1,10) ON CONFLICT DO NOTHING; CREATE TABLE IF NOT EXISTS rpm_fmic_ai_writer_attempts(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,sku text NOT NULL,state text NOT NULL,created_at timestamptz NOT NULL DEFAULT NOW(),input_tokens integer,output_tokens integer);`)})().catch(e=>{setupPromise=undefined;throw e});await setupPromise}
export async function GET(request:Request){
 try{await setup();await setupProductionResearch();const db=getDbPool(),q=(new URL(request.url).searchParams.get('q')??'').trim().slice(0,120);
 if(new URL(request.url).searchParams.get('live')==='1'){const live=(await db.query('SELECT sku,product->>\'name\' AS name,phase,created_at,progress_at,live,diagnostic FROM rpm_fmic_ai_research_drafts ORDER BY created_at DESC LIMIT 30')).rows;const writer=(await db.query("SELECT count(*)::int AS used,count(*) FILTER(WHERE state='requested' AND created_at>NOW()-interval '100 seconds')::int AS active FROM rpm_fmic_ai_writer_attempts")).rows[0];return reply({live,writerUsed:writer.used,writerActive:writer.active>0,production:await productionStatus()})}
 if(new URL(request.url).searchParams.get('production')==='1')return reply(await productionStatus());
 const drafts=(await db.query('SELECT a.sku,a.product,a.phase,a.description,a.report,a.sources,a.input_tokens,a.output_tokens,a.intelligence,a.intro,a.created_at,a.progress_at,a.live,a.diagnostic,(a.archive IS NOT NULL) AS has_archive,(d.sku IS NOT NULL) AS has_saved_description,COALESCE(d.published,false) AS published FROM rpm_fmic_ai_research_drafts a LEFT JOIN rpm_fmic_product_descriptions d ON d.sku=a.sku ORDER BY a.created_at DESC')).rows;
 const candidates=(await db.query<ResearchProduct>(`WITH pool AS (SELECT ${cols},row_number() OVER(PARTITION BY c.target_category[1] ORDER BY c.sku) AS n FROM rpm_fmic_catalog c WHERE c.available AND c.mapping_status IN ('exact','normalized','manual') AND cardinality(c.target_category)>=2 AND length(c.name) BETWEEN 5 AND 500 AND ($1='' OR strpos(lower(c.name),lower($1))>0 OR strpos(lower(c.sku),lower($1))>0) AND ${missing} AND NOT EXISTS(SELECT 1 FROM rpm_fmic_ai_research_drafts a WHERE a.sku=c.sku)) SELECT sku,name,target_category,mapping_status,brand,mpn,ean FROM pool ORDER BY n,target_category[1],sku LIMIT 20`,[q])).rows;
 const limit=Number((await db.query('SELECT attempt_limit FROM rpm_fmic_ai_research_control WHERE id=1')).rows[0]?.attempt_limit??researchLimit);
 const writerStats=(await db.query("SELECT count(*)::int AS used,count(*) FILTER(WHERE state='requested' AND created_at>NOW()-interval '100 seconds')::int AS active FROM rpm_fmic_ai_writer_attempts")).rows[0];
 const pilotUsed=Number((await db.query('SELECT count(*) FROM rpm_fmic_ai_research_drafts a WHERE NOT EXISTS(SELECT 1 FROM rpm_ai_production_items i WHERE i.sku=a.sku AND i.started_at IS NOT NULL)')).rows[0].count);
 return reply({production:await productionStatus(),pilotUsed,writerLimit,writerUsed:writerStats.used,writerActive:writerStats.active>0,configured:!!process.env.RPM_CATALOG_AI_KEY,limit,model:researchModel,candidates,drafts:drafts.map(d=>({...d,review_issues:researchReviewIssues(d.intelligence,d.report)}))});
 }catch{return reply({error:'Błąd odczytu AI Research'},500)}
}
export async function POST(request:Request){
 try{const origin=request.headers.get('origin'),host=request.headers.get('host');if(!origin||!host||new URL(origin).host!==host)return reply({error:'Niedozwolone pochodzenie'},403);
 const body=await request.json();const {action,sku,confirm}=body;
 await setup();await setupProductionResearch();const db=getDbPool();
 if(action==='production-enqueue'){
  if(confirm!=='AUTHORIZE_PRODUCTION_RESEARCH')return reply({error:'Wymagana zgoda na płatną partię'},400);
  const {count,category,writeCopy}=body;
  try{return reply(await enqueueProduction(count,category,writeCopy))}catch(e){return reply({error:e instanceof Error?e.message:'Błąd kolejki'},409)}
 }
 if(action==='production-control'){
  if(confirm!=='CONTROL_PRODUCTION_RESEARCH')return reply({error:'Wymagane potwierdzenie'},400);
  try{await controlProduction(body.command,body.runId);return reply({ok:true})}catch(e){return reply({error:e instanceof Error?e.message:'Błąd kolejki'},409)}
 }
 if(action==='extend-limit'){
  if(confirm!=='EXTEND_PILOT_BY_FIVE')return reply({error:'Wymagane potwierdzenie dodatkowych pięciu prób'},400);
  const extended=await db.query('UPDATE rpm_fmic_ai_research_control SET attempt_limit=15 WHERE id=1 AND attempt_limit=10 RETURNING attempt_limit');
  if(!extended.rowCount)return reply({error:'Dodatkowy limit już przyznano'},409);
  return reply({ok:true,limit:15});
 }
 if(typeof sku!=='string'||!sku||sku.length>120)return reply({error:'Nieprawidłowe SKU'},400);
 if(action==='recover'){
  if(confirm!=='RECOVER_LOCAL_ONLY')return reply({error:'Wymagane potwierdzenie lokalnej analizy'},400);
  const old=(await db.query("SELECT phase,archive,report,sources,live,input_tokens,output_tokens FROM rpm_fmic_ai_research_drafts WHERE sku=$1 AND phase='rejected'",[sku])).rows[0];
  if(!old)return reply({error:'Brak odrzuconego wyniku do analizy'},409);
  const result=recoverSavedResearch(old);
  if(!result||!['review','specs'].includes(result.phase))return reply({ok:true,recovered:false,diagnostic:result?.diagnostic||'Brak kompletnej zapisanej odpowiedzi i cytowań. Nie można odzyskać danych bez nowego researchu.'});
  const updated=await db.query("UPDATE rpm_fmic_ai_research_drafts SET phase=$9,description=$2,report=$3,sources=$4::jsonb,intelligence=$5::jsonb,intro=$6,technical=$7::jsonb,diagnostic=$8,progress_at=NOW() WHERE sku=$1 AND phase='rejected' RETURNING sku",[sku,result.description,result.report,JSON.stringify(result.sources),JSON.stringify(result.intelligence),result.intro,JSON.stringify(result.technical),('Odzyskano lokalnie. Wymaga ręcznej weryfikacji. '+result.diagnostic).slice(0,4000),result.phase]);
  if(!updated.rowCount)return reply({error:'Wynik zmienił się podczas analizy'},409);
  return reply({ok:true,recovered:true,phase:result.phase});
 }
 if(action==='write'){
  const key=process.env.RPM_CATALOG_AI_KEY;
  if(confirm!=='WRITE_WITHOUT_WEB'||!key)return reply({error:'Wymagany klucz i potwierdzenie płatnego pisania opisu'},400);
  const client=await db.connect();let attempt:string,product:ResearchProduct,data:NonNullable<ReturnType<typeof parseIntelligence>>;
  try{
   await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(27391,13)');
   const active=(await client.query("SELECT EXISTS(SELECT 1 FROM rpm_fmic_ai_research_drafts WHERE phase='requested' AND created_at>NOW()-interval '190 seconds') OR EXISTS(SELECT 1 FROM rpm_fmic_ai_writer_attempts WHERE state='requested' AND created_at>NOW()-interval '100 seconds') OR EXISTS(SELECT 1 FROM rpm_ai_production_items WHERE state='running') OR EXISTS(SELECT 1 FROM rpm_ai_production_runs WHERE state='running') AS busy")).rows[0]?.busy;
   if(active){await client.query('ROLLBACK');return reply({error:'Inne zadanie AI jest aktywne'},409)}
   const used=Number((await client.query('SELECT count(*) FROM rpm_fmic_ai_writer_attempts')).rows[0].count);
   if(used>=writerLimit){await client.query('ROLLBACK');return reply({error:'Wyczerpano osobny limit pisania opisów'},409)}
   const row=(await client.query(`SELECT a.product,a.intelligence,a.sources,a.report FROM rpm_fmic_ai_research_drafts a JOIN rpm_fmic_catalog c ON c.sku=a.sku WHERE a.sku=$1 AND a.phase='specs' AND c.available AND c.name=a.product->>'name' AND to_jsonb(c.target_category)=a.product->'target_category' AND c.mapping_status=a.product->>'mapping_status' AND COALESCE(c.data->>'brand','')=COALESCE(a.product->>'brand','') AND COALESCE(c.data->>'mpn','')=COALESCE(a.product->>'mpn','') AND COALESCE(c.data->>'ean','')=COALESCE(a.product->>'ean','') AND ${missing} FOR UPDATE OF a`,[sku])).rows[0];
   const checked=row&&Array.isArray(row.sources)?parseIntelligence(row.intelligence,row.sources.map((s:{url:string})=>s.url)):null;
   if(!row||!checked||!intelligenceCount(checked)){await client.query('ROLLBACK');return reply({error:'Brak aktualnych parametrów z przypisanymi źródłami lub produkt ma już opis'},409)}
   if(researchReviewIssues(checked,row.report).length){await client.query('ROLLBACK');return reply({error:'Research zawiera nierozstrzygnięte uwagi. Najpierw zweryfikuj źródła w edytorze ręcznym; nie pobrano płatnej próby pisania.'},409)}
   product=row.product;data=checked;
   attempt=(await client.query("INSERT INTO rpm_fmic_ai_writer_attempts(sku,state) VALUES($1,'requested') RETURNING id",[sku])).rows[0].id;
   await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
  try{
   const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(60000),body:JSON.stringify(writerRequest(product,data))});
   if(!response.ok)throw Error('HTTP '+response.status);
   const result=parseWriterResponse(await response.json(),data);
   const finish=await db.connect();
   try{
    await finish.query('BEGIN');
    const changed=result.ok?await finish.query("UPDATE rpm_fmic_ai_research_drafts SET phase='review',description=$2,intro=$3,technical=$4::jsonb,progress_at=NOW() WHERE sku=$1 AND phase='specs' AND intelligence=$5::jsonb AND NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=$1) RETURNING sku",[sku,result.description,result.intro,JSON.stringify(result.technical),JSON.stringify(data)]):null;
    const ok=!!changed?.rowCount;
    await finish.query("UPDATE rpm_fmic_ai_writer_attempts SET state=$2,input_tokens=$3,output_tokens=$4 WHERE id=$1",[attempt,ok?'review':'rejected',result.inputTokens,result.outputTokens]);
    await finish.query("UPDATE rpm_fmic_ai_research_drafts SET input_tokens=input_tokens+$2,output_tokens=output_tokens+$3 WHERE sku=$1",[sku,result.inputTokens,result.outputTokens]);
    await finish.query('COMMIT');
    return reply({ok:true,phase:ok?'review':'specs',diagnostic:ok?'Opis gotowy do weryfikacji':'Nie przyjęto opisu. Parametry i źródła pozostały zapisane.'});
   }catch(e){await finish.query('ROLLBACK').catch(()=>{});throw e}finally{finish.release()}
  }catch(e){
   await db.query("UPDATE rpm_fmic_ai_writer_attempts SET state='failed' WHERE id=$1 AND state='requested'",[attempt]).catch(()=>{});
   return reply({error:'Niepotwierdzony wynik pisania opisu. Parametry zachowano. Brak automatycznego ponowienia.'},502);
  }
 }
 if(action==='save'){
  if(confirm!=='SAVE_REVIEWED_RESEARCH')return reply({error:'Wymagane potwierdzenie weryfikacji'},400);
  const inserted=await db.query(`INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,publication_origin,intelligence,technical)
 SELECT c.sku,a.description,left(COALESCE(c.data->>'brand',''),200),false,'rpm-ai-research-v1',a.intelligence,a.technical
 FROM rpm_fmic_catalog c JOIN rpm_fmic_ai_research_drafts a ON a.sku=c.sku
 WHERE c.sku=$1 AND a.phase='review' AND a.description<>'' AND jsonb_array_length(a.sources)>0 AND c.available AND c.name=a.product->>'name' AND to_jsonb(c.target_category)=a.product->'target_category' AND c.mapping_status=a.product->>'mapping_status' AND COALESCE(c.data->>'brand','')=COALESCE(a.product->>'brand','') AND COALESCE(c.data->>'mpn','')=COALESCE(a.product->>'mpn','') AND COALESCE(c.data->>'ean','')=COALESCE(a.product->>'ean','') AND ${missing} ON CONFLICT(sku) DO NOTHING RETURNING sku`,[sku]);
  if(!inserted.rowCount)return reply({error:'Dane produktu zmieniły się lub opis już istnieje'},409);
  return reply({saved:1});
 }
 const key=process.env.RPM_CATALOG_AI_KEY;if(action!=='generate'||confirm!=='GENERATE_RESEARCH_ONE'||!key)return reply({error:'Wymagany klucz i zgoda na płatne wywołanie'},400);
 const client=await db.connect();let product:ResearchProduct;
 try{await client.query('BEGIN');await client.query('SELECT pg_advisory_xact_lock(27391,13)');
 const active=await client.query("SELECT 1 FROM rpm_fmic_ai_research_drafts WHERE phase='requested' AND created_at>NOW()-interval '190 seconds' LIMIT 1");
 const writing=await client.query("SELECT 1 FROM rpm_fmic_ai_writer_attempts WHERE state='requested' AND created_at>NOW()-interval '100 seconds' LIMIT 1");
 const production=(await client.query("SELECT EXISTS(SELECT 1 FROM rpm_ai_production_items WHERE state='running') OR EXISTS(SELECT 1 FROM rpm_ai_production_runs WHERE state='running') AS busy")).rows[0]?.busy;
 if(active.rowCount||writing.rowCount||production){await client.query('ROLLBACK');return reply({error:'Inny research jest w trakcie. Nie uruchamiamy równoległych płatnych zapytań.'},409)}
 const count=Number((await client.query('SELECT count(*) FROM rpm_fmic_ai_research_drafts a WHERE NOT EXISTS(SELECT 1 FROM rpm_ai_production_items i WHERE i.sku=a.sku AND i.started_at IS NOT NULL)')).rows[0].count);
 const limit=Number((await client.query('SELECT attempt_limit FROM rpm_fmic_ai_research_control WHERE id=1')).rows[0]?.attempt_limit??researchLimit);
 if(count>=limit){await client.query('ROLLBACK');return reply({error:'Wyczerpano limit pilotażu'},409)}
 const row=(await client.query<ResearchProduct>(`SELECT ${cols} FROM rpm_fmic_catalog c WHERE c.sku=$1 AND c.available AND c.mapping_status IN ('exact','normalized','manual') AND cardinality(c.target_category)>=2 AND length(c.name) BETWEEN 5 AND 500 AND ${missing}`,[sku])).rows[0];
 if(!row){await client.query('ROLLBACK');return reply({error:'Produkt niedostępny lub ma już opis'},409)}
 product=row;const reserved=await client.query("INSERT INTO rpm_fmic_ai_research_drafts(sku,product,phase,live,progress_at) VALUES($1,$2::jsonb,'requested',jsonb_build_object('stage','connecting','searches',0,'characters',0,'message','Łączenie z OpenAI'),NOW()) ON CONFLICT DO NOTHING",[sku,JSON.stringify(row)]);
 if(!reserved.rowCount){await client.query('ROLLBACK');return reply({error:'Research już zlecono'},409)}
 await client.query('COMMIT');
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
 try{const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(150000),body:JSON.stringify({...researchRequest(product),stream:true})});
 if(!response.ok||!response.body)throw Error('HTTP '+response.status);
 const completed=await consumeResearchStream(response.body,async progress=>{await db.query("UPDATE rpm_fmic_ai_research_drafts SET live=$2::jsonb,progress_at=NOW() WHERE sku=$1 AND phase='requested'",[sku,JSON.stringify(progress)])});
 const archive=researchArchive(completed);
 if(archive)await db.query('UPDATE rpm_fmic_ai_research_drafts SET archive=$2::jsonb WHERE sku=$1',[sku,JSON.stringify(archive)]);
 const result=parseResearchResponse(completed);
 await db.query('UPDATE rpm_fmic_ai_research_drafts SET phase=$2,description=$3,report=$4,sources=$5::jsonb,input_tokens=$6,output_tokens=$7,intelligence=$8::jsonb,intro=$9,technical=$10::jsonb,diagnostic=$11,progress_at=NOW() WHERE sku=$1',[sku,result.phase,result.description,result.report,JSON.stringify(result.sources),result.inputTokens,result.outputTokens,JSON.stringify(result.intelligence),result.intro,JSON.stringify(result.technical),result.diagnostic]);
 return reply({ok:true,phase:result.phase,diagnostic:result.diagnostic});
 }catch(e){const name=e instanceof Error?e.name:'',message=e instanceof Error?e.message:'';
 const diagnostic=name==='TimeoutError'||name==='AbortError'?'Przekroczono limit czasu odpowiedzi API':/^HTTP \d{3}$/.test(message)?'OpenAI API: '+message:message==='AI_STREAM_TRUNCATED'?'Połączenie zakończone przed kompletną odpowiedzią':message==='AI_RESPONSE_FAILED'?'API zgłosiło niepowodzenie odpowiedzi':message==='AI_INCOMPLETE'?'API zgłosiło niepełną odpowiedź':'Błąd przetwarzania lub zapisu odpowiedzi';
 await db.query("UPDATE rpm_fmic_ai_research_drafts SET phase='failed',diagnostic=$2,progress_at=NOW() WHERE sku=$1",[sku,diagnostic]).catch(()=>{});
 return reply({error:diagnostic+'. Brak automatycznego ponowienia.'},502)}
 }catch{return reply({error:'Błąd AI Research'},500)}
}
