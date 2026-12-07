import {NextResponse} from 'next/server';
import {catalogQuery} from '../../../../../lib/catalog-query-budget';
import {getDbPool} from '../../../../../lib/db';
import {visibleCatalog,primaryCategory,alternateCategory,categoryExpansion,categoryMembership} from '../../../../../lib/fmic-category-membership';
import {FMIC_CATEGORY_TREE} from '../../../../../fmic-categories';
import {buildCategoryAudit,type CategoryAuditPath} from '../../../../../lib/fmic-catalog-audit';
import {resolveCategoryPath} from '../../../../../category-routing';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const indexName='rpm_fmic_alternate_category_gin_v2';
const paths:string[][]=[];
function walk(nodes:typeof FMIC_CATEGORY_TREE,parent:string[]=[]){for(const node of nodes){const path=[...parent,node.name];paths.push(path);walk(node.children??[],path)}}
walk(FMIC_CATEGORY_TREE);
export async function GET(request:Request){
 try{
  const params=new URL(request.url).searchParams;
  if(params.has('category')){
   const path=resolveCategoryPath(params.get('category')??'');
   if(!path?.length)return NextResponse.json({error:'Niepoprawna kategoria'},{status:400,headers});
   // Exact full raw-SKU membership for independent supplier export comparison.
   const rows=await catalogQuery<{sku:string}>('SELECT sku FROM rpm_fmic_catalog WHERE '+visibleCatalog+' AND '+categoryMembership('$1')+' ORDER BY sku',[path]);
   return NextResponse.json({path,skus:rows.rows.map(r=>r.sku)},{headers});
  }
  const [counts,index]=await Promise.all([
   catalogQuery<CategoryAuditPath>(`SELECT memberships.path AS path,count(*) FILTER (WHERE memberships.path=${primaryCategory})::int AS direct,count(*)::int AS listed,count(*) FILTER (WHERE available)::int AS available,count(*) FILTER (WHERE btrim(source_category)='' OR source_category='Produkty bez kategorii')::int AS "missingSource",count(*) FILTER (WHERE COALESCE(jsonb_array_length(data->'images'),0)=0)::int AS "missingImages" FROM rpm_fmic_catalog ${categoryExpansion} WHERE ${visibleCatalog} GROUP BY 1`),
   catalogQuery<{ready:boolean}>("SELECT EXISTS(SELECT 1 FROM pg_index WHERE indexrelid=to_regclass('public.'||$1) AND indisvalid AND indisready) AS ready",[indexName])
  ]);
  return NextResponse.json({...buildCategoryAudit(paths,counts.rows),indexReady:index.rows[0]?.ready===true,checkedAt:new Date().toISOString()},{headers});
 }catch{return NextResponse.json({error:'Audyt chwilowo niedostępny. Spróbuj ponownie.'},{status:503,headers})}
}
export async function POST(request:Request){
 try{
  const origin=request.headers.get('origin'),host=request.headers.get('host');
  if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
  const body=await request.text();if(body!=='BUILD_CATEGORY_INDEX')return NextResponse.json({error:'Wymagane potwierdzenie'},{status:400,headers});
  const client=await getDbPool().connect();
  try{
   const lock=await client.query('SELECT pg_try_advisory_lock(27391,12) AS acquired');
   if(!lock.rows[0]?.acquired)return NextResponse.json({error:'Przebudowa indeksów już trwa'},{status:409,headers});
   await client.query("SET lock_timeout='5s'");
   await client.query("SET statement_timeout='5min'");
   const status=async()=>(await client.query("SELECT indisvalid,indisready FROM pg_index WHERE indexrelid=to_regclass('public.'||$1)",[indexName])).rows[0];
   const before=await status();
   if(before&&!before.indisvalid)await client.query('DROP INDEX CONCURRENTLY IF EXISTS public.'+indexName);
   await client.query('CREATE INDEX CONCURRENTLY IF NOT EXISTS '+indexName+' ON public.rpm_fmic_catalog USING gin (('+alternateCategory+')) WHERE '+visibleCatalog);
   const after=await status();
   if(!after?.indisvalid||!after?.indisready)throw Error('Index not ready');
   return NextResponse.json({indexReady:true},{headers});
  }finally{client.release(true)}
 }catch{return NextResponse.json({error:'Nie udało się utworzyć indeksu. Sprawdź logi i ponów w spokojniejszym okresie.'},{status:503,headers})}
}
