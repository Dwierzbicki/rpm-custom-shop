import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {inspectProduct} from '../../../../../lib/fmic-enrichment';
import {inspectImage} from '../../../../../lib/fmic-image-quality';
import {boundedAuthBody,trustedOrigin} from '../../../../../lib/native-auth-security';
import {invalidateFmicSearchCache} from '../../../../../lib/fmic-search-performance';
import {helChart} from '../../../../../lib/fmic-display';

const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request){
 if(!trustedOrigin(request))return reply({error:'Niedozwolone pochodzenie'},403);
 const raw=await boundedAuthBody(request,4096);
 if(!raw)return reply({error:'Brak danych.'},400);
 let input;
 try{input=JSON.parse(raw)}catch{return reply({error:'Błędny JSON.'},400)}
 const sku=input?.sku;
 if(typeof sku!=='string'||!sku.trim()||sku.length>120)return reply({error:'Sprawdź SKU.'},400);
 const db=getDbPool();
 const where=`sku=$1 AND available AND data->'images'='[]'::jsonb AND coalesce(data->>'feed_missing','false')<>'true'`;
 try{
  const row=(await db.query("SELECT name,data->>'url' AS url,data->>'mpn' AS mpn,data->>'ean' AS ean FROM rpm_fmic_catalog WHERE "+where,[sku])).rows[0];
  if(!row)return reply({error:'Wybierz dostępny SKU bez zdjęć w XML.'},409);
  const remote=await inspectProduct(sku,{persist:false,exactCase:true});
  const data=remote.data;
  if(remote.source_url!==row.url||row.name.trim()!==data.name.trim()||(data.mpn&&row.mpn&&data.mpn!==row.mpn))
   return reply({error:'Rozbieżność nazwy lub numeru części. Wymagana weryfikacja.'},409);
  const urls=data.images.filter(s=>!s.includes('..')&&!/%2e|%2f/i.test(s)&&/^https:\/\/fmic\.pl\/media\/catalog\/product\/[\w./%-]+\.(?:jpg|jpeg|png|webp)$/i.test(s)
   &&s!==helChart&&!/placeholder|no.image|HEL_Brakeline-1\./i.test(s)).slice(0,4);
  if(!input.approve)return reply({sku,name:row.name,source:row.url,mpn:row.mpn,ean:row.ean,urls:[...new Set(urls)]});
  if(input.approve!==true||input.name!==row.name||input.source!==row.url||input.ean!==row.ean||input.mpn!==row.mpn||!urls.includes(input.url))
   return reply({error:'Ponów podgląd wariantu.'},409);
  const audit=await inspectImage(input.url);
  if(audit.status!=='ok'||!audit.hash)return reply({error:'Nie można potwierdzić jakości zdjęcia.'},422);
  const result=await db.query(`WITH approved AS (UPDATE rpm_fmic_catalog SET data=data||jsonb_build_object('images',jsonb_build_array($2::text),'rpm_photo_approved',true)
   WHERE ${where} AND name=$3 AND data->>'url'=$4 AND (data->>'mpn') IS NOT DISTINCT FROM $5::text
    AND (data->>'ean') IS NOT DISTINCT FROM $7::text
    AND NOT EXISTS(SELECT 1 FROM rpm_fmic_image_audit WHERE (url=$2 OR hash=$6) AND status IN ('blank','missing','watermarked','review'))
    RETURNING sku), checked AS (
    INSERT INTO rpm_fmic_image_audit(url,status,checked_at,hash) SELECT $2::text,'ok',NOW(),$6::text FROM approved
    ON CONFLICT(url) DO UPDATE SET status='ok',checked_at=NOW(),hash=EXCLUDED.hash,detail=NULL
    WHERE rpm_fmic_image_audit.status IN ('ok','pending')
   ) SELECT sku FROM approved`,
   [sku,input.url,row.name,row.url,row.mpn,audit.hash,row.ean]);
  if(!result.rowCount)return reply({error:'Produkt zmienił się lub zdjęcie wymaga kontroli.'},409);
  invalidateFmicSearchCache();
  return reply({saved:sku});
 }catch{return reply({error:'Nie potwierdzono zdjęcia u dostawcy. Sprawdź kartę i spróbuj ponownie.'},502)}
}
