import {NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
import {getDbPool} from '../../../../../lib/db';
import {setupEnrichment} from '../../../../../lib/fmic-enrichment';
import {profiles,generateDescription,descriptionSkipReason,type ProfileId,type CatalogInput} from '../../../../../lib/rpm-description-engine';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const fingerprint=(row:CatalogInput,description:string)=>createHash('sha256').update(JSON.stringify([row,description])).digest('hex');
const cols="c.sku,c.name,c.target_category,c.mapping_status,c.data->>'brand' AS brand";
const missing="NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku) AND NOT EXISTS(SELECT 1 FROM rpm_fmic_enrichment e WHERE e.sku=c.sku AND NULLIF(trim(e.data->>'description'),'') IS NOT NULL)";
export async function GET(request:Request){
 try{await setupEnrichment();const db=getDbPool(),q=new URL(request.url).searchParams,id=q.get('profile'),p=profiles.find(x=>x.id===id);
 if(!p)return NextResponse.json({profiles:profiles.map(({id,label})=>({id,label}))},{headers});
 const after=q.get('after')??'';if(after.length>120)return NextResponse.json({error:'Nieprawidłowy kursor'},{status:400,headers});
 const result=await db.query<CatalogInput>(`SELECT ${cols} FROM rpm_fmic_catalog c WHERE c.target_category && $1::text[] AND c.mapping_status IN ('exact','normalized','manual') AND c.available AND c.sku>$2 AND ${missing} ORDER BY c.sku LIMIT 1001`,[p.categories,after]);
 const items=[],skipped:Record<string,number>={},examples:{sku:string;name:string;reason:string}[]=[];
 let scanned=0,cursor=after;
 for(const row of result.rows.slice(0,1000)){
  scanned++;cursor=row.sku;
  const generated=generateDescription(row,p.id);
  if(generated)items.push({sku:row.sku,name:row.name,...generated,fingerprint:fingerprint(row,generated.description)});
  else{const reason=descriptionSkipReason(row,p.id);skipped[reason]=(skipped[reason]??0)+1;if(examples.length<20)examples.push({sku:row.sku,name:row.name,reason})}
  if(items.length===200)break;
 }
 return NextResponse.json({items,scanned,skipped,examples,next:result.rows.length>scanned?cursor:null},{headers});
 }catch(e){console.error('Description engine read',e);return NextResponse.json({error:'Błąd podglądu opisów'},{status:500,headers})}
}
export async function POST(request:Request){
 try{const origin=request.headers.get('origin'),host=request.headers.get('host');if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 const {profile,items,publish,confirm}=await request.json();const p=profiles.find(x=>x.id===profile);
 if(!p||!Array.isArray(items)||items.length<1||items.length>200||typeof publish!=='boolean'||confirm!==(publish?'PUBLISH_GENERATED':'SAVE_GENERATED')||items.some(x=>!x||typeof x.sku!=='string'||x.sku.length>120||typeof x.fingerprint!=='string'||!/^[a-f0-9]{64}$/.test(x.fingerprint))||new Set(items.map(x=>x.sku)).size!==items.length)return NextResponse.json({error:'Nieprawidłowa partia'},{status:400,headers});
 await setupEnrichment();const db=getDbPool(),client=await db.connect();
 try{await client.query('BEGIN');const rows=(await client.query<CatalogInput>(`SELECT ${cols} FROM rpm_fmic_catalog c WHERE c.sku=ANY($1::text[]) AND c.available AND ${missing} ORDER BY c.sku FOR SHARE OF c`,[items.map(x=>x.sku)])).rows;
 let saved=0;const payload=[];
 for(const row of rows){const g=generateDescription(row,p.id as ProfileId);if(!g||fingerprint(row,g.description)!==items.find(x=>x.sku===row.sku)?.fingerprint)continue;payload.push({sku:row.sku,description:g.description,brand:g.brand})}
 if(payload.length){const r=await client.query(`INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,publication_origin) SELECT x->>'sku',x->>'description',x->>'brand',$2,'rpm-generator-v1' FROM jsonb_array_elements($1::jsonb) x ON CONFLICT(sku) DO NOTHING RETURNING sku`,[JSON.stringify(payload),publish]);saved=r.rowCount??0}
 await client.query('COMMIT');return NextResponse.json({saved,skipped:items.length-saved,published:publish},{headers});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
 }catch(e){console.error('Description engine save',e);return NextResponse.json({error:'Nie udało się zapisać partii'},{status:500,headers})}
}
