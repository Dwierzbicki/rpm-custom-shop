import {isFmicCatalogEnabled} from './fmic-catalog-access';
import {imageOrderSql} from './fmic-image-ranking';
import {NextResponse} from 'next/server';
import {getDbPool} from './db';
import {visibleCatalog} from './fmic-category-membership';
const headers={'Cache-Control':'private, no-store'};
export async function respondToFmicQuotes(request:Request,maxSkus:number){
 try{
  if(!isFmicCatalogEnabled())return NextResponse.json({error:'Katalog jeszcze niedostępny'},{status:503,headers});
  if(!(request.headers.get('content-type')??'').includes('application/json'))return NextResponse.json({error:'Wymagany JSON'},{status:415,headers});
  let body;
  try{body=await request.json()}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400,headers})}
  const skus:unknown=body?.skus;
  if(!Array.isArray(skus)||skus.length<1||skus.length>maxSkus||!skus.every(s=>typeof s==='string'&&s.length>0&&s.length<=120))return NextResponse.json({error:'Niepoprawne indeksy'},{status:400,headers});
  const rows=await getDbPool().query("SELECT sku,name,proposed_gross,available,updated_at,(SELECT img.url FROM jsonb_array_elements_text(data->'images') WITH ORDINALITY AS img(url,pos) LEFT JOIN rpm_fmic_image_audit a ON a.url=img.url WHERE COALESCE(a.status,'pending') NOT IN ('blank','missing') ORDER BY "+imageOrderSql+" LIMIT 1) AS image FROM rpm_fmic_catalog WHERE sku=ANY($1::text[]) AND "+visibleCatalog,[Array.from(new Set(skus))]);
  const items=rows.rows.map(p=>({sku:p.sku,name:p.name,unitPrice:Number(p.proposed_gross),available:p.available===true,image:p.image,updatedAt:p.updated_at}));
  return NextResponse.json({items,checkoutEnabled:false},{headers});
 }catch(e){console.error('FMIC quote failed',e);return NextResponse.json({error:'Nie udało się sprawdzić katalogu'},{status:503,headers})}
}
