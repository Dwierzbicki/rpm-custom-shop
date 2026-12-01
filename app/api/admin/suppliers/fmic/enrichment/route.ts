import {NextResponse} from 'next/server';
import {internalReviewLines,researchReviewIssues} from '../../../../../lib/product-intelligence';
import {parseProductTechnical} from '../../../../../lib/fmic-technical';
import {getDbPool} from '../../../../../lib/db';
import {setupEnrichment,inspectProduct} from '../../../../../lib/fmic-enrichment';
import {setupDescriptionQueue} from '../../../../../lib/fmic-description-worker';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(request:Request){
 try{await setupEnrichment();const db=getDbPool();const r=await db.query('SELECT sku,source_url,data,fetched_at FROM rpm_fmic_enrichment ORDER BY fetched_at DESC LIMIT 20');const sku=(new URL(request.url).searchParams.get('sku')??'').trim().slice(0,120);const [stats,product]=await Promise.all([db.query("SELECT (SELECT count(*)::int FROM rpm_fmic_catalog) AS total,(SELECT count(*)::int FROM rpm_fmic_enrichment) AS fetched,(SELECT count(*)::int FROM rpm_fmic_product_descriptions WHERE description<>'') AS assigned,(SELECT count(*)::int FROM rpm_fmic_product_descriptions WHERE published AND description<>'') AS published"),sku?db.query("SELECT c.sku,c.name,c.data->>'url' AS source_url,c.data->>'brand' AS feed_brand,e.data AS extracted,d.description,d.brand,d.published,(d.sku IS NOT NULL) AS has_saved_description,d.research_resolution FROM rpm_fmic_catalog c LEFT JOIN rpm_fmic_enrichment e ON e.sku=c.sku LEFT JOIN rpm_fmic_product_descriptions d ON d.sku=c.sku WHERE c.sku=$1",[sku]):Promise.resolve({rows:[]})]);const item=product.rows[0]??null;
 if(item&&sku){
  item.review_issues=internalReviewLines(item.description);
  // Research stays private, independent of the public description. Do not initialize
  // a paid workflow just to read an existing research result.
  const table=(await db.query("SELECT to_regclass('rpm_fmic_ai_research_drafts') AS name")).rows[0]?.name;
  if(table){
   const evidence=(await db.query(`SELECT a.phase,a.report,a.sources,a.description,a.product->>'brand' AS brand,
    to_jsonb(a)->>'diagnostic' AS diagnostic,to_jsonb(a)->'intelligence' AS intelligence,
    (c.name=a.product->>'name' AND to_jsonb(c.target_category)=a.product->'target_category' AND c.mapping_status=a.product->>'mapping_status' AND COALESCE(c.data->>'brand','')=COALESCE(a.product->>'brand','') AND COALESCE(c.data->>'mpn','')=COALESCE(a.product->>'mpn','') AND COALESCE(c.data->>'ean','')=COALESCE(a.product->>'ean','')) AS identity_matches
    FROM rpm_fmic_ai_research_drafts a JOIN rpm_fmic_catalog c ON c.sku=a.sku WHERE a.sku=$1`,[sku])).rows[0];
   item.research=evidence??null;
   item.review_issues=[...new Set([...researchReviewIssues(evidence?.intelligence,evidence?.report),...internalReviewLines(item.description)])];
  }
 }
 return NextResponse.json({enabled:process.env.FMIC_ENRICHMENT_ALLOWED==='1',rows:r.rows,stats:stats.rows[0],product:item},{headers})}
 catch(e){console.error('FMIC enrichment read',e);return NextResponse.json({error:'Błąd odczytu'}, {status:500,headers})}
}
export async function POST(request:Request){
 try{
 const origin=request.headers.get('origin'),host=request.headers.get('host');
 if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 if(process.env.FMIC_ENRICHMENT_ALLOWED!=='1')return NextResponse.json({error:'Pilotaż wymaga potwierdzenia zasad FMIC i konfiguracji FMIC_ENRICHMENT_ALLOWED=1'},{status:403,headers});
 const {sku}=await request.json();if(typeof sku!=='string'||!sku.trim()||sku.length>120)return NextResponse.json({error:'Podaj prawidłowe SKU'},{status:400,headers});
 await setupDescriptionQueue();const client=await getDbPool().connect();let locked=false,manual=false;
 try{
 const reservation=await client.query('SELECT pg_try_advisory_lock(27391,4) AS acquired');manual=reservation.rows[0].acquired;
 if(!manual)return NextResponse.json({error:'Trwa inne ręczne pobieranie. Poczekaj na jego zakończenie.'},{status:409,headers});
 await client.query("UPDATE rpm_fmic_description_control SET manual_until=NOW()+interval '90 seconds' WHERE id=1");
 const deadline=Date.now()+45000;
 while(Date.now()<deadline&&!request.signal.aborted){
 const lock=await client.query('SELECT pg_try_advisory_lock(27391,3) AS acquired');locked=lock.rows[0].acquired;
 if(locked){
 const state=await client.query("SELECT (next_request_at IS NULL OR next_request_at<=NOW()) AS ready,last_error FROM rpm_fmic_description_control WHERE id=1");
 if(/HTTP (403|429|503)/.test(state.rows[0]?.last_error??''))return NextResponse.json({error:'Pobieranie wstrzymane po blokadzie dostawcy. Wznów kolejkę dopiero po uzgodnieniu dostępu z FMIC.'},{status:409,headers});
 if(state.rows[0]?.ready){
 await client.query("UPDATE rpm_fmic_description_control SET next_request_at=NOW()+interval '120 seconds' WHERE id=1");
 try{return NextResponse.json(await inspectProduct(sku.trim()),{headers})}
 catch(e){if(/HTTP (403|429|503)/.test(String(e)))await client.query('UPDATE rpm_fmic_description_control SET enabled=false,last_error=$1 WHERE id=1',[String(e).slice(0,400)]);throw e}finally{await client.query("UPDATE rpm_fmic_description_control SET next_request_at=GREATEST(COALESCE(next_request_at,NOW()),NOW()+interval '120 seconds') WHERE id=1")}
 }
 await client.query('SELECT pg_advisory_unlock(27391,3)');locked=false;
 }
 await new Promise(r=>setTimeout(r,1000));
 }
 return NextResponse.json({error:'Nie udało się uzyskać wolnego terminu pobrania. Spróbuj ponownie.'},{status:503,headers});
 }finally{
 if(locked)await client.query('SELECT pg_advisory_unlock(27391,3)').catch(()=>{});
 if(manual){await client.query('UPDATE rpm_fmic_description_control SET manual_until=NULL WHERE id=1').catch(()=>{});await client.query('SELECT pg_advisory_unlock(27391,4)').catch(()=>{})}
 client.release()
 }
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message.slice(0,250):'Błąd pilotażu'},{status:422,headers})}
}

export async function PUT(request:Request){
 try{
 const origin=request.headers.get('origin'),host=request.headers.get('host');
 if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
 const {sku,description,brand,published,aiResearch,researchResolution}=await request.json();
 if(typeof sku!=='string'||!sku.trim()||sku.length>120||typeof description!=='string'||description.length>30000||typeof brand!=='string'||brand.length>200||typeof published!=='boolean'||(published&&!description.trim()))return NextResponse.json({error:'Nieprawidłowe dane opisu'},{status:400,headers});
 await setupEnrichment();const db=getDbPool();
 const source=(await db.query('SELECT name,target_category FROM rpm_fmic_catalog WHERE sku=$1',[sku.trim()])).rows[0];
 if(!source)return NextResponse.json({error:'Nie znaleziono SKU'},{status:404,headers});
 const resolution=typeof researchResolution==='string'?researchResolution.trim():'';
 if(resolution.length>2000)return NextResponse.json({error:'Uzasadnienie weryfikacji jest zbyt długie'},{status:400,headers});
 if(published){
  if(internalReviewLines(description).length)return NextResponse.json({error:'Opis zawiera wewnętrzne uwagi researchu. Najpierw zweryfikuj sporne dane i popraw opis.'},{status:409,headers});
  const table=(await db.query("SELECT to_regclass('rpm_fmic_ai_research_drafts') AS name")).rows[0]?.name;
  const evidence=table?(await db.query("SELECT intelligence,report FROM rpm_fmic_ai_research_drafts WHERE sku=$1",[sku.trim()])).rows[0]:null;
  const previous=(await db.query("SELECT description FROM rpm_fmic_product_descriptions WHERE sku=$1",[sku.trim()])).rows[0];
  if((researchReviewIssues(evidence?.intelligence,evidence?.report).length||internalReviewLines(previous?.description).length)&&resolution.length<20)return NextResponse.json({error:'Wymagane udokumentowane rozstrzygnięcie rozbieżności: wskaż sprawdzoną wartość i źródło (min. 20 znaków).'}, {status:409,headers});
 }
 if(aiResearch===true){
  // Opening AI output is a preview, not a save. Only insert if no description
  // appeared in the meantime, and verify identity against the original snapshot.
  const table=(await db.query("SELECT to_regclass('rpm_fmic_ai_research_drafts') AS name")).rows[0]?.name;
  if(table){
   const snapshot=(await db.query("SELECT a.description,a.product FROM rpm_fmic_ai_research_drafts a WHERE a.sku=$1 AND a.phase='review'",[sku.trim()])).rows[0];
   if(snapshot){
    const technical=parseProductTechnical(source.name,description.trim(),source.target_category??[],sku.trim());
    const inserted=await db.query(`INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,technical,publication_origin,intelligence,research_resolution)
     SELECT c.sku,$2,$3,$4,CASE WHEN $2=a.description AND $3=COALESCE(c.data->>'brand','') THEN COALESCE(a.technical,$5::jsonb) ELSE $5::jsonb END,'manual',CASE WHEN $2=a.description AND $3=COALESCE(c.data->>'brand','') THEN a.intelligence ELSE NULL END,$6
     FROM rpm_fmic_catalog c JOIN rpm_fmic_ai_research_drafts a ON a.sku=c.sku
     WHERE c.sku=$1 AND a.phase='review' AND c.name=a.product->>'name' AND to_jsonb(c.target_category)=a.product->'target_category' AND c.mapping_status=a.product->>'mapping_status' AND COALESCE(c.data->>'brand','')=COALESCE(a.product->>'brand','') AND COALESCE(c.data->>'mpn','')=COALESCE(a.product->>'mpn','') AND COALESCE(c.data->>'ean','')=COALESCE(a.product->>'ean','')
     ON CONFLICT(sku) DO NOTHING RETURNING sku`,[sku.trim(),description.trim(),brand.trim(),published,JSON.stringify(technical),published?resolution:null]);
    if(!inserted.rowCount)return NextResponse.json({error:'Opis już zapisano lub dane produktu zmieniły się. Otwórz produkt ponownie.'},{status:409,headers});
    return NextResponse.json({ok:true},{headers});
   }
  }
  // Old batch drafts have no structured evidence: still prevent overwrites.
  const technical=parseProductTechnical(source.name,description.trim(),source.target_category??[],sku.trim());
  const inserted=await db.query("INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,technical,publication_origin,research_resolution) SELECT sku,$2,$3,$4,$5::jsonb,'manual',$6 FROM rpm_fmic_catalog WHERE sku=$1 ON CONFLICT(sku) DO NOTHING RETURNING sku",[sku.trim(),description.trim(),brand.trim(),published,JSON.stringify(technical),published?resolution:null]);
  if(!inserted.rowCount)return NextResponse.json({error:'Opis już istnieje. Otwórz produkt ponownie.'},{status:409,headers});
  return NextResponse.json({ok:true},{headers});
 }
 const technical=parseProductTechnical(source.name,description.trim(),source.target_category??[],sku.trim());
 const result=await db.query("INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,technical,publication_origin,research_resolution) SELECT sku,$2,$3,$4,$5::jsonb,'manual',$6 FROM rpm_fmic_catalog WHERE sku=$1 ON CONFLICT(sku) DO UPDATE SET description=EXCLUDED.description,brand=EXCLUDED.brand,published=EXCLUDED.published,technical=CASE WHEN rpm_fmic_product_descriptions.intelligence IS NOT NULL AND rpm_fmic_product_descriptions.description=EXCLUDED.description AND rpm_fmic_product_descriptions.brand=EXCLUDED.brand THEN rpm_fmic_product_descriptions.technical ELSE EXCLUDED.technical END,intelligence=CASE WHEN rpm_fmic_product_descriptions.description=EXCLUDED.description AND rpm_fmic_product_descriptions.brand=EXCLUDED.brand THEN rpm_fmic_product_descriptions.intelligence ELSE NULL END,publication_origin='manual',research_resolution=EXCLUDED.research_resolution,updated_at=NOW() RETURNING sku",[sku.trim(),description.trim(),brand.trim(),published,JSON.stringify(technical),published?resolution:null]);
 if(!result.rowCount)return NextResponse.json({error:'Nie znaleziono SKU'},{status:404,headers});
 return NextResponse.json({ok:true},{headers});
 }catch(e){console.error('Save FMIC description',e);return NextResponse.json({error:'Nie udało się zapisać opisu'},{status:500,headers})}
}
