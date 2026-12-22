import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {setupEnrichment} from '../../../../../lib/fmic-enrichment';
import {allCandidates} from '../../../../../lib/motolab-build-plan';
import {parseProductTechnical} from '../../../../../lib/fmic-technical';
import {internalReviewLines} from '../../../../../lib/product-intelligence';
import {instructions,readDrafts} from '../../../../../lib/description-pack';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers});
const identity=`encode(sha256(convert_to(jsonb_build_array(c.sku,c.name,c.target_category,c.mapping_status,
 c.data->>'brand',c.data->>'mpn',c.data->>'ean',e.data->'properties')::text,'UTF8')),'hex')`;
const eligible=`c.available AND COALESCE(c.data->>'feed_missing','false')<>'true'
 AND NOT EXISTS (SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku)`;

export async function GET(request:Request){
  const params=new URL(request.url).searchParams;
  const limit=Number(params.get('limit')??20);
  if(![10,20,50,100].includes(limit)) return reply({error:'Nieprawidłowy rozmiar paczki.'},400);
  const builder=params.get('builder')==='1';
  const keys=builder?[...new Set(Object.values(allCandidates).map(p=>p.sku))]:null;
  try{
    await setupEnrichment();
    const result=await getDbPool().query(`SELECT c.sku,c.name,c.data->>'brand' AS brand,
      c.data->>'mpn' AS mpn,c.data->>'ean' AS ean,e.data->'properties' AS properties,${identity} AS version
      FROM rpm_fmic_catalog c LEFT JOIN rpm_fmic_enrichment e ON e.sku=c.sku
      WHERE ${eligible} AND ($1::text[] IS NULL OR c.sku=ANY($1))
      AND ($2::text='' OR strpos(lower(c.name),lower($2))>0)
      ORDER BY c.sku LIMIT $3`,[keys,(params.get('q')??'').trim().slice(0,100),limit]);
    return reply({instructions,products:result.rows});
  }catch{return reply({error:'Nie udało się przygotować paczki.'},500)}
}

export async function POST(request:Request){
  if(!request.headers.get('content-type')?.startsWith('application/json')) return reply({error:'Wymagany JSON.'},415);
  if(Number(request.headers.get('content-length'))>2_000_000) return reply({error:'Maksymalnie 2 MB.'},413);
  let drafts;
  try{drafts=readDrafts(await request.text())}
  catch(error){return reply({error:error instanceof Error?error.message:'Błędna paczka.'},400)}
  if(drafts.some(d=>internalReviewLines(d.description).length)) return reply({error:'Usuń wewnętrzne uwagi z opisów.'},400);
  try{
    await setupEnrichment();
    const db=getDbPool();
    const {rows}=await db.query(`SELECT sku,target_category FROM rpm_fmic_catalog WHERE sku=ANY($1::text[])`,[drafts.map(d=>d.sku)]);
    const items=drafts.map(d=>({...d,technical:parseProductTechnical(d.name,d.description,rows.find(r=>r.sku===d.sku)?.target_category??[],d.sku)}));
    // Check the snapshot in the insert itself. A concurrent editor always wins.
    const saved=await db.query(`INSERT INTO rpm_fmic_product_descriptions
      (sku,description,brand,published,technical,publication_origin)
      SELECT c.sku,x.description,COALESCE(c.data->>'brand',''),false,x.technical,'manual'
      FROM jsonb_to_recordset($1::jsonb) AS x(sku text,name text,version text,description text,technical jsonb)
      JOIN rpm_fmic_catalog c ON c.sku=x.sku AND c.name=x.name
      LEFT JOIN rpm_fmic_enrichment e ON e.sku=c.sku
      WHERE ${eligible} AND x.version=${identity}
      ORDER BY c.sku ON CONFLICT(sku) DO NOTHING RETURNING sku`,[JSON.stringify(items)]);
    return reply({saved:saved.rows.map(r=>r.sku)});
  }catch{return reply({error:'Błąd zapisu. Sprawdź szkice przed ponowieniem.'},500)}
}
