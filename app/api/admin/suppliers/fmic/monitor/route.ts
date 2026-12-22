import {NextRequest,NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {boundedAuthBody,trustedOrigin} from '../../../../../lib/native-auth-security';
import {parseOffers,compareOffers} from '../../../../../lib/fmic-price-monitor';

export const dynamic='force-dynamic';
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});

export async function GET(request:NextRequest){
 const sku=request.nextUrl.searchParams.get('sku')?.trim()||'';
 if(sku.length>120)return reply({error:'Za długi kod SKU.'},400);
 try{
  const db=getDbPool();
  const result=await db.query(`WITH audit AS (
    SELECT sku,source_price,proposed_gross,discount,greatest(0.01,round(source_price*(100-discount)/100,2)) expected
    FROM rpm_fmic_catalog CROSS JOIN rpm_fmic_settings WHERE id=1
   ) SELECT (SELECT discount FROM rpm_fmic_settings WHERE id=1) discount,
   count(*)::int total,count(*) FILTER(WHERE proposed_gross<>expected)::int errors,
   count(*) FILTER(WHERE proposed_gross>source_price*(100-discount)/100)::int reduced,
   count(*) FILTER(WHERE proposed_gross>=source_price)::int no_saving,
   (SELECT json_agg(sample) FROM (SELECT * FROM audit WHERE proposed_gross<>expected ORDER BY sku LIMIT 20) sample) sample
   FROM audit`);
  if(result.rows[0].discount==null)return reply({error:'Brak ustawień FMIC.'},503);
  const initialized=await db.query("SELECT to_regclass('rpm_fmic_price_changes') AS history");
  const history=initialized.rows[0].history?await db.query('SELECT id,sku,old_price,new_price,changed_at FROM rpm_fmic_price_changes '+
    (sku?'WHERE sku=$1 ':'')+'ORDER BY id DESC LIMIT 50',sku?[sku]:[]):{rows:[]};
  return reply({...result.rows[0],history:history.rows});
 }catch{return reply({error:'Nie udało się odczytać monitora. Sprawdź inicjalizację katalogu FMIC.'},503)}
}

export async function POST(request:NextRequest){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 const raw=await boundedAuthBody(request,256000);
 if(raw===null)return reply({error:'Za duży plik.'},413);
 let offers;
 try{offers=parseOffers(raw)}catch(e){return reply({error:(e as Error).message},400)}
 try{
  const products=await getDbPool().query(`SELECT sku,source_price,proposed_gross,available FROM rpm_fmic_catalog
    WHERE sku=ANY($1::text[]) AND COALESCE(data->>'feed_missing','false')<>'true'`,[offers.map(o=>o.sku)]);
  return reply(compareOffers(offers,products.rows));
 }catch{return reply({error:'Nie udało się porównać cen.'},503)}
}
