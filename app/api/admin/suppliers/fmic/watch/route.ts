import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {watchSnapshot,watchList} from '../../../../../lib/fmic-watch';
export const dynamic='force-dynamic';
export async function GET(){
 const headers={'Cache-Control':'private, no-store'};
 try{
  const products=await getDbPool().query("SELECT sku,proposed_gross FROM rpm_fmic_catalog WHERE sku=ANY($1::text[]) AND available AND data->>'feed_missing' IS DISTINCT FROM 'true' AND name ILIKE '%Turbosmart%'",[watchList.map(o=>o.sku)]);
  const rows=process.env.RPM_PRICE_WATCH==='0'?[]:watchSnapshot();
  return NextResponse.json(rows.map(r=>{
   const product=products.rows.find(p=>p.sku===r.sku);
   return {...r,rpm:product&&Number(product.proposed_gross)>0?Math.round(Number(product.proposed_gross)*100):null};
  }),{headers});
 }catch{return NextResponse.json({error:'Monitor jest chwilowo niedostępny.'},{status:503,headers})}
}
