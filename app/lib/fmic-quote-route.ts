import {boundedAuthBody,trustedOrigin} from './native-auth-security';
import {isFmicCatalogEnabled} from './fmic-catalog-access';
import {imageOrderSql} from './fmic-image-ranking';
import {NextResponse} from 'next/server';
import {getDbPool} from './db';
import {visibleCatalog} from './fmic-category-membership';
const headers={'Cache-Control':'private, no-store'};
export async function respondToFmicQuotes(request:Request,maxSkus:number,adminPreview=false){
 try{
  if(!adminPreview&&!isFmicCatalogEnabled())return NextResponse.json({error:'Katalog jeszcze niedostępny'},{status:503,headers});
  if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=='application/json')return NextResponse.json({error:'Wymagany JSON'},{status:415,headers});
  if(!trustedOrigin(request))return NextResponse.json({error:'Niedozwolone pochodzenie'},{status:403,headers});
  const raw=await boundedAuthBody(request,Math.max(8192,maxSkus*800+1024));if(raw===null)return NextResponse.json({error:'Zbyt duże żądanie'},{status:413,headers});
  let body;
  try{body=JSON.parse(raw)}catch{return NextResponse.json({error:'Niepoprawny JSON'},{status:400,headers})}
  const skus:unknown=body?.skus;
  if(!Array.isArray(skus)||skus.length<1||skus.length>maxSkus||!skus.every(s=>typeof s==='string'&&s.length>0&&s.length<=120))return NextResponse.json({error:'Niepoprawne indeksy'},{status:400,headers});
  const rows=await getDbPool().query("SELECT sku,name,proposed_gross,(available AND COALESCE(data->>'feed_missing','false')<>'true') AS available,updated_at,(SELECT img.url FROM jsonb_array_elements_text(data->'images') WITH ORDINALITY AS img(url,pos) LEFT JOIN rpm_fmic_image_audit a ON a.url=img.url WHERE COALESCE(a.status,'pending') NOT IN ('blank','missing') ORDER BY "+imageOrderSql+" LIMIT 1) AS image FROM rpm_fmic_catalog WHERE sku=ANY($1::text[]) AND "+visibleCatalog,[Array.from(new Set(skus))]);
  const items=rows.rows.map(p=>({sku:p.sku,name:p.name,unitPrice:Number(p.proposed_gross),available:p.available===true,image:p.image,updatedAt:p.updated_at}));
  return NextResponse.json({items,checkoutEnabled:false},{headers});
 }catch(e){console.error('FMIC quote failed',e instanceof Error?e.name:'unknown');return NextResponse.json({error:'Nie udało się sprawdzić katalogu'},{status:503,headers})}
}
