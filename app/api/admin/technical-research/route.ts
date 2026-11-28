import {NextResponse} from 'next/server';
import {getDbPool} from '../../../lib/db';
import {setupWebResearch} from '../../../lib/web-product-research';
import {startWebResearchWorker} from '../../../lib/web-product-research-worker';
import {researchConfigured,researchSearchProvider,researchSearchKeyConfigured,researchSearchUsage,TAVILY_MONTHLY_LIMIT} from '../../../lib/web-product-research-search';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
const configured=researchConfigured;
export async function GET(){
 try{
  await setupWebResearch();const db=getDbPool();
  const [control,counts,recent,fmic]=await Promise.all([
   db.query('SELECT c.*,p.name AS active_name,NOW() AS server_time FROM rpm_web_research_control c LEFT JOIN rpm_fmic_catalog p ON p.sku=c.active_sku WHERE c.id=1'),
   db.query("SELECT count(*)::int AS total,count(*) FILTER(WHERE status='published')::int AS published,count(*) FILTER(WHERE status='no_match')::int AS no_match,count(*) FILTER(WHERE status='error')::int AS errors,count(*) FILTER(WHERE status='published' AND CASE WHEN jsonb_typeof(data->'manufacturerFields')='array' THEN jsonb_array_length(data->'manufacturerFields')>0 ELSE false END)::int AS manufacturer FROM rpm_web_product_research"),
   db.query("SELECT sku,catalog_name,status,checked_at,data->'fields' AS fields,data->'manufacturerFields' AS manufacturer_fields,data->'sources' AS sources,data->'conflicts' AS conflicts,leads FROM rpm_web_product_research ORDER BY checked_at DESC LIMIT 20"),
   db.query('SELECT enabled,heartbeat,last_error,next_request_at FROM rpm_fmic_description_control WHERE id=1').catch(()=>({rows:[]}))
  ]);
  return NextResponse.json({configured:configured(),provider:researchSearchProvider(),monthlyUsed:await researchSearchUsage(db),monthlyLimit:TAVILY_MONTHLY_LIMIT,searchKeyConfigured:researchSearchKeyConfigured(),hostsConfigured:!!process.env.RPM_RESEARCH_ALLOWED_HOSTS?.trim(),control:control.rows[0],counts:counts.rows[0],recent:recent.rows,fmic:fmic.rows[0]??null},{headers});
 }catch(e){console.error('Research admin unavailable',String(e).slice(0,200));return NextResponse.json({error:'Nie udało się odczytać statusu researchu.'},{status:500,headers})}
}
export async function POST(request:Request){
 try{
  const origin=request.headers.get('origin'),host=request.headers.get('host');
  if(!origin||!host||new URL(origin).host!==host)return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
  const body=await request.json();if(!['start','pause'].includes(body?.action))return NextResponse.json({error:'Nieznana akcja'},{status:400,headers});
  if(body.action==='start'&&!configured())return NextResponse.json({error:'Uzupełnij konfigurację API wyszukiwania i dozwolone domeny w Render.'},{status:409,headers});
  await setupWebResearch();await getDbPool().query("UPDATE rpm_web_research_control SET enabled=$1,stage=$2 WHERE id=1",[body.action==='start',body.action==='start'?'queue':'paused']);
  if(body.action==='start')startWebResearchWorker();
  return NextResponse.json({ok:true},{headers});
 }catch(e){console.error('Research control failed',String(e).slice(0,200));return NextResponse.json({error:'Błąd sterowania researchem'},{status:500,headers})}
}
