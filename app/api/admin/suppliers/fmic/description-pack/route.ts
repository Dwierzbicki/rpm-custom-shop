import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {setupEnrichment} from '../../../../../lib/fmic-enrichment';
import {allCandidates} from '../../../../../lib/motolab-build-plan';
import {parseProductTechnical} from '../../../../../lib/fmic-technical';
import {internalReviewLines} from '../../../../../lib/product-intelligence';
import {listingVariantLookupCtes} from '../../../../../lib/listing-variants';
import {instructions,readDrafts,packLimits,publicationIssue} from '../../../../../lib/description-pack';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const identity=`encode(sha256(convert_to(jsonb_build_array(c.sku,c.name,c.target_category,c.mapping_status,
 c.data->>'brand',c.data->>'mpn',c.data->>'ean',e.data->'properties')::text,'UTF8')),'hex')`;
const eligible=`c.available AND COALESCE(c.data->>'feed_missing','false')<>'true'
 AND NOT EXISTS (SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku)`;

export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const limit=Number(params.get('limit')??1000);
  if(!packLimits.includes(limit)) return reply({error:'Nieprawidłowy rozmiar paczki.'},400);
  const builder=params.get('builder')==='1';
  const keys=builder?[...new Set(Object.values(allCandidates).map(p=>p.sku))]:null;
  try{
    await setupEnrichment();
    const db=getDbPool();
    const groups=(await db.query("SELECT to_regclass('rpm_variant_families') AS present")).rows[0].present;
    const result=await db.query(`WITH ${groups?listingVariantLookupCtes:"variant_members AS (SELECT NULL::text variant_sku,NULL::text family_id,NULL::text variant_color WHERE false)"}
      SELECT v.family_id AS family,v.variant_color AS color, c.sku,c.name,c.data->>'brand' AS brand,
      c.data->>'mpn' AS mpn,c.data->>'ean' AS ean,e.data->'properties' AS properties,${identity} AS version
      FROM rpm_fmic_catalog c LEFT JOIN rpm_fmic_enrichment e ON e.sku=c.sku
      LEFT JOIN variant_members v ON v.variant_sku=c.sku
      WHERE ${eligible} AND ($1::text[] IS NULL OR c.sku=ANY($1))
      AND ($2::text='' OR strpos(lower(c.name),lower($2))>0)
      AND ($4::text='' OR c.sku>$4) ORDER BY c.sku LIMIT $3`,[keys,(params.get('q')??'').trim().slice(0,100),limit,(params.get('after')??'').slice(0,120)]);
    const next=result.rows.length===limit?result.rows[limit-1].sku:null;
    const products=result.rows.sort((a,b)=>String(a.family??a.sku).localeCompare(String(b.family??b.sku)));
    return reply({instructions,products,next});
  }catch{return reply({error:'Nie udało się przygotować paczki.'},500)}
}

export async function POST(request:Request){return writePack(request,false)}
export async function PUT(request:Request){
  if(request.headers.get('x-rpm-action')!=='publish-reviewed')return reply({error:'Wymagane potwierdzenie publikacji.'},400);
  return writePack(request,true);
}
async function writePack(request:Request,publish:boolean){
  if(!request.headers.get('content-type')?.startsWith('application/json')) return reply({error:'Wymagany JSON.'},415);
  if(Number(request.headers.get('content-length'))>2_000_000) return reply({error:'Maksymalnie 2 MB.'},413);
  let drafts:ReturnType<typeof readDrafts>;
  try{drafts=readDrafts(await request.text())}
  catch(error){return reply({error:error instanceof Error?error.message:'Błędna paczka.'},400)}
  if(!publish&&drafts.some(d=>internalReviewLines(d.description).length)) return reply({error:'Usuń wewnętrzne uwagi z opisów.'},400);
  try{
    await setupEnrichment();
    const db=getDbPool();
    const guard=publish&&(await db.query("SELECT to_regclass('rpm_fmic_ai_research_drafts') AS present")).rows[0].present;
    const research=guard?'EXISTS (SELECT 1 FROM rpm_fmic_ai_research_drafts a WHERE a.sku=c.sku)':'false';
    const {rows}=await db.query(`SELECT c.sku,c.target_category,c.mapping_status,${research} AS review
      FROM rpm_fmic_catalog c WHERE c.sku=ANY($1::text[])`,[drafts.map(d=>d.sku)]);
    const held:Record<string,string>=Object.create(null);
    if(publish) drafts=drafts.filter(d=>{
      const row=rows.find(r=>r.sku===d.sku);
      const reason=!row?'Brak SKU':row.review?'Sprawdź raport AI':
        !['exact','normalized','manual'].includes(row.mapping_status)?'Sprawdź kategorię':
        internalReviewLines(d.description).length?'Uwagi wewnętrzne':publicationIssue(d);
      if(reason)held[d.sku]=reason;
      return !reason;
    });
    const items=drafts.map(d=>({...d,technical:parseProductTechnical(d.name,d.description,rows.find(r=>r.sku===d.sku)?.target_category??[],d.sku)}));
    // Check the snapshot in the insert itself. A concurrent editor always wins.
    const saved=await db.query(`INSERT INTO rpm_fmic_product_descriptions
      (sku,description,brand,published,technical,publication_origin)
      SELECT c.sku,x.description,COALESCE(c.data->>'brand',''),$2::boolean,x.technical,'manual'
      FROM jsonb_to_recordset($1::jsonb) AS x(sku text,name text,version text,description text,technical jsonb)
      JOIN rpm_fmic_catalog c ON c.sku=x.sku AND c.name=x.name
      LEFT JOIN rpm_fmic_enrichment e ON e.sku=c.sku
      WHERE ${eligible} AND x.version=${identity}
        AND (NOT $2::boolean OR (c.mapping_status IN ('exact','normalized','manual') AND NOT (${research})))
      ORDER BY c.sku ON CONFLICT(sku) DO NOTHING RETURNING sku`,[JSON.stringify(items),publish]);
    const keys=saved.rows.map(r=>r.sku);
    for(const d of drafts)if(!keys.includes(d.sku))held[d.sku]='Istniejący wpis, zmiana danych lub niedostępność';
    return reply({saved:keys,held,published:publish});
  }catch{return reply({error:'Błąd zapisu. Sprawdź szkice przed ponowieniem.'},500)}
}
