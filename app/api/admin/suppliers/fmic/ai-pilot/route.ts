import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {setupEnrichment} from '../../../../../lib/fmic-enrichment';
import {buildRequest,readResult,pilotLimit,pilotModel,type PilotProduct,type PilotResult} from '../../../../../lib/fmic-ai-pilot';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
async function setup(){await setupEnrichment();await getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_fmic_ai_pilot(
 id integer PRIMARY KEY CHECK(id=1), phase text NOT NULL, products jsonb NOT NULL,
 results jsonb NOT NULL DEFAULT '[]', batch_id text, file_id text, created_at timestamptz NOT NULL DEFAULT NOW()
 )`)}
const key=()=>process.env.RPM_CATALOG_AI_KEY;
async function api(path:string,init:RequestInit={}){
 const secret=key();if(!secret)throw Error('Brak klucza API');
 const r=await fetch('https://api.openai.com/v1'+path,{...init,headers:{Authorization:'Bearer '+secret,...init.headers},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('OpenAI HTTP '+r.status);
 return r;
}
const post=(path:string,data:unknown)=>api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
async function state(){return (await getDbPool().query('SELECT * FROM rpm_fmic_ai_pilot WHERE id=1')).rows[0]}
const cols="c.sku,c.name,c.target_category,c.mapping_status,c.data->>'brand' AS brand";
const missing="NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku) AND NOT EXISTS(SELECT 1 FROM rpm_fmic_enrichment e WHERE e.sku=c.sku AND NULLIF(trim(e.data->>'description'),'') IS NOT NULL)";
export async function GET(){try{await setup();const row=await state();return reply({configured:!!key(),model:pilotModel,limit:pilotLimit,pilot:row?{phase:row.phase,count:row.products.length,results:row.results,createdAt:row.created_at}:null})}catch{return reply({error:'Błąd odczytu pilotażu'},500)}}
export async function POST(request:Request){
 try{const origin=request.headers.get('origin'),host=request.headers.get('host');if(!origin||!host||new URL(origin).host!==host)return reply({error:'Niedozwolone pochodzenie'},403);
 const body=await request.json();await setup();const db=getDbPool();
 if(body.action==='start'){
  if(body.confirm!=='START_100_AI'||!key())return reply({error:'Wymagany klucz i jawna zgoda na płatną partię'},400);
  if(await state())return reply({error:'Pilotaż już istnieje. Nie uruchamiamy drugiej płatnej partii.'},409);
  const rows=(await db.query<Omit<PilotProduct,'requestId'>>(`WITH pool AS (SELECT ${cols},row_number() OVER(PARTITION BY c.target_category[1] ORDER BY c.sku) AS n FROM rpm_fmic_catalog c WHERE c.available AND c.mapping_status IN ('exact','normalized','manual') AND cardinality(c.target_category)>=2 AND length(c.name) BETWEEN 5 AND 500 AND ${missing}) SELECT sku,name,target_category,mapping_status,brand FROM pool ORDER BY n, target_category[1],sku LIMIT $1`,[pilotLimit])).rows;
  if(!rows.length)return reply({error:'Brak produktów do pilotażu'},409);
  const products=rows.map((r,i)=>({...r,requestId:'rpm-'+i}));
  const inserted=await db.query("INSERT INTO rpm_fmic_ai_pilot(id,phase,products) VALUES(1,'submitting',$1::jsonb) ON CONFLICT DO NOTHING",[JSON.stringify(products)]);
  if(!inserted.rowCount)return reply({error:'Pilotaż już istnieje'},409);
  try{
   const form=new FormData();form.append('purpose','batch');form.append('file',new Blob([products.map(r=>JSON.stringify(buildRequest(r))).join('\n')+'\n'],{type:'application/jsonl'}),'rpm-pilot.jsonl');
   const file=await (await api('/files',{method:'POST',body:form})).json();
   if(typeof file.id!=='string'||!/^file-[A-Za-z0-9_-]+$/.test(file.id))throw Error('Nieprawidłowy identyfikator pliku');
   await db.query('UPDATE rpm_fmic_ai_pilot SET file_id=$1 WHERE id=1',[file.id]);
   const batch=await (await post('/batches',{input_file_id:file.id,endpoint:'/v1/responses',completion_window:'24h',metadata:{purpose:'rpm-description-pilot-v1'}})).json();
   if(typeof batch.id!=='string'||!/^batch_[A-Za-z0-9_-]+$/.test(batch.id))throw Error('Nieprawidłowy identyfikator partii');
   await db.query("UPDATE rpm_fmic_ai_pilot SET batch_id=$1,phase='submitted' WHERE id=1",[batch.id]);return reply({ok:true});
  }catch{await db.query("UPDATE rpm_fmic_ai_pilot SET phase='submission-uncertain' WHERE id=1").catch(()=>{});return reply({error:'Nie udało się potwierdzić wysłania. Nie ponawiamy automatycznie; sprawdź partię w OpenAI.'},502)}
 }
 const row=await state();if(!row)return reply({error:'Brak pilotażu'},404);
 if(body.action==='check'){
  if(row.phase==='review'||row.phase==='failed')return reply({ok:true});
  if(!row.batch_id||!/^batch_[A-Za-z0-9_-]+$/.test(row.batch_id))return reply({error:'Brak potwierdzonego ID partii; sprawdź panel OpenAI.'},409);
  const batch=await (await api('/batches/'+row.batch_id)).json();
  if(!['completed','expired','cancelled','failed'].includes(batch.status))return reply({ok:true,status:batch.status});
  const products=row.products as PilotProduct[];
  let lines:any[]=[];
  if(typeof batch.output_file_id==='string'&&/^file-[A-Za-z0-9_-]+$/.test(batch.output_file_id)){
   const r=await api('/files/'+batch.output_file_id+'/content');
   const raw=await r.text();if(raw.length>2_000_000)throw Error('Za duży wynik');
   lines=raw.split('\n').filter(Boolean).map(s=>JSON.parse(s));
  }
  const results=products.map(p=>readResult(p,lines.find(l=>l.custom_id===p.requestId)));
  await db.query("UPDATE rpm_fmic_ai_pilot SET phase=$1,results=$2::jsonb WHERE id=1 AND phase NOT IN ('review','failed')",[results.some(r=>r.status==='review')?'review':'failed',JSON.stringify(results)]);
  return reply({ok:true});
 }
 if(body.action==='save'){
  if(row.phase!=='review'||!Array.isArray(body.skus)||body.skus.length<1||body.skus.length>pilotLimit||body.skus.some((s:unknown)=>typeof s!=='string'))return reply({error:'Nieprawidłowy wybór'},400);
  const products=row.products as PilotProduct[],results=row.results as PilotResult[];
  const payload=results.filter(r=>r.status==='review'&&body.skus.includes(r.sku)).flatMap(r=>{const p=products.find(x=>x.sku===r.sku);return p?[{...p,description:r.description}]:[]});
  const inserted=await db.query(`INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,publication_origin)
 SELECT c.sku,x->>'description',left(COALESCE(x->>'brand',''),200),false,'rpm-ai-pilot-v1'
 FROM jsonb_array_elements($1::jsonb) x JOIN rpm_fmic_catalog c ON c.sku=x->>'sku'
 WHERE c.available AND c.name=x->>'name' AND to_jsonb(c.target_category)=x->'target_category' AND c.mapping_status=x->>'mapping_status'
 AND COALESCE(c.data->>'brand','')=COALESCE(x->>'brand','') AND ${missing}
 ON CONFLICT(sku) DO NOTHING RETURNING sku`,[JSON.stringify(payload)]);
  return reply({saved:inserted.rowCount??0});
 }
 return reply({error:'Nieznana akcja'},400);
 }catch(e){console.error('AI catalog pilot failed',e instanceof Error?e.name:'unknown');return reply({error:'Operacja AI nie powiodła się. Nie ponawiamy płatnych zapytań automatycznie.'},500)}
}
