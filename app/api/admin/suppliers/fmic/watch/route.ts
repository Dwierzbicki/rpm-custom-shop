import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {priceHistory} from '../../../../../lib/fmic-watch-history';
import {watchSnapshot,watchList} from '../../../../../lib/fmic-watch';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const headers={'Cache-Control':'private, no-store'};
 try{
  const params=new URL(request.url).searchParams;
  if(params.has('sku')){
   const pair=watchList.find(r=>r.sku===params.get('sku')&&new URL(r.url).hostname===params.get('host'));
   const shop=process.env.RPM_PRICE_WATCH!=='0'&&pair&&watchSnapshot().find(r=>r.url===pair.url)?.shop;
   if(!pair||!shop||process.env.RPM_PRICE_WATCH==='0')return NextResponse.json({error:'Nieznana oferta.'},{status:404,headers});
   return NextResponse.json(await priceHistory(pair.sku,shop),{headers});
  }
  const products=await getDbPool().query("SELECT sku,proposed_gross FROM rpm_fmic_catalog WHERE sku=ANY($1::text[]) AND available AND data->>'feed_missing' IS DISTINCT FROM 'true' AND (name ILIKE '%Turbosmart%' OR (sku ~ '^[0-9]{6}[AB]$' AND starts_with(name,sku||':')))",[watchList.map(o=>o.sku)]);
  const rows=process.env.RPM_PRICE_WATCH==='0'?[]:watchSnapshot();
  const bySku=new Map(products.rows.map(p=>[p.sku,p] as const));
  return NextResponse.json(rows.map(r=>{
   const product=bySku.get(r.sku);
   return {...r,rpm:product&&Number(product.proposed_gross)>0?Math.round(Number(product.proposed_gross)*100):null};
  }),{headers});
 }catch{return NextResponse.json({error:'Monitor jest chwilowo niedostępny.'},{status:503,headers})}
}
