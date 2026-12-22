import {suggestion,suggestions} from '../../../../../lib/fmic-editorial';
import {NextResponse} from 'next/server';
import {getDbPool} from '../../../../../lib/db';
import {getCatalog} from '../../../../../lib/catalog-db';
import {visibleCatalog} from '../../../../../lib/fmic-category-membership';
import {storefrontName,reviewedCopy} from '../../../../../lib/fmic-display';
import {productPath} from '../../../../../lib/product-path';
import {origin,plainText,realImages} from '../../../../../lib/seo-content';
import {merchantBrand,draftChecks,draftXml,descriptionStatus,issues,type Draft} from '../../../../../lib/fmic-merchant';

export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'};
const size=1000;
const active="available AND COALESCE(data->>'feed_missing','false')<>'true' AND "+visibleCatalog;
export async function GET(req:Request){
 const params=new URL(req.url).searchParams;
 const page=Number(params.get('page')||1),mode=params.get('mode')||'summary';
 if(!Number.isInteger(page)||page<1||page>10000||!['summary','xml','report','photos','editorial'].includes(mode))
  return NextResponse.json({error:'Sprawdź zakres.'},{status:400,headers});
 const db=getDbPool();
 try{
  if(mode==='summary'){
   const stats=(await db.query(`SELECT count(*)::int total,
    count(*) FILTER(WHERE coalesce(jsonb_array_length(c.data->'images'),0)=0)::int missing,
    count(*) FILTER(WHERE coalesce(jsonb_array_length(c.data->'images'),0)=0 AND c.name ILIKE '%przewody hamulcowe HEL%')::int hel_missing,
    count(*) FILTER(WHERE coalesce(trim(c.data->>'mpn'),'')='')::int no_mpn,
    count(*) FILTER(WHERE c.data->>'mpn'=c.sku)::int same_mpn,
    count(*) FILTER(WHERE trim(c.data->>'ean')<>'' AND trim(c.data->>'ean') !~ '^([0-9]{8}|[0-9]{12,14})
    count(*) FILTER(WHERE coalesce(trim(c.data->>'ean'),'')='')::int no_ean,
    count(*) FILTER(WHERE c.data->>'rpm_photo_approved'='true')::int recovered,
    count(*) FILTER(WHERE NOT coalesce(d.published,false) OR trim(d.description)='')::int unpublished,
    count(*) FILTER(WHERE d.published AND length(trim(d.description)) NOT BETWEEN 120 AND 5000)::int lengths,
    count(*) FILTER(WHERE d.published AND strpos(d.description,c.sku)=0)::int no_code
    FROM (SELECT * FROM rpm_fmic_catalog WHERE ${active}) c LEFT JOIN rpm_fmic_product_descriptions d USING(sku)`)).rows[0];
   return NextResponse.json({...stats,size,pages:Math.ceil(stats.total/size)},{headers});
  }
  if(mode==='editorial'){
   const result=await db.query(`SELECT sku,name FROM rpm_fmic_catalog WHERE ${active} AND sku=ANY($1::text[]) ORDER BY sku`,[suggestions.map(r=>r.sku)]);
   return NextResponse.json(result.rows.flatMap(r=>{
    const draft=suggestion(r.sku,r.name);
    return draft?[{sku:r.sku,name:r.name,...draft}]:[];
   }),{headers});
  }
  if(mode==='photos'){
   const rows=await db.query(`SELECT sku,name FROM rpm_fmic_catalog WHERE ${active} AND coalesce(jsonb_array_length(data->'images'),0)=0 ORDER BY (name ILIKE '%przewody hamulcowe HEL%'),sku LIMIT 25 OFFSET $1`,[(page-1)*25]);
   return NextResponse.json(rows.rows,{headers});
  }
  const manual=new Set((await getCatalog()).map(p=>p.sku));
  const prefilter=mode==='xml'?` AND (data->>'ean') ~ '^[0-9]{8,14}$'
   AND EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=rpm_fmic_catalog.sku AND d.published AND (trim(d.brand)<>'' OR coalesce(trim(data->>'brand'),'')<>'' OR rpm_fmic_catalog.sku LIKE 'FP-%' OR rpm_fmic_catalog.sku LIKE 'FMICPRO-%' OR rpm_fmic_catalog.sku LIKE 'ECU-SET%' OR rpm_fmic_catalog.name ILIKE 'MENZERNA %' OR rpm_fmic_catalog.sku LIKE 'TS-%' OR rpm_fmic_catalog.sku LIKE '%-BOS'))
   AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(data->'images') i(url) JOIN rpm_fmic_image_audit a ON a.url=i.url AND a.status='ok')`:'';
  const result=await db.query(`WITH batch AS MATERIALIZED (
    SELECT * FROM rpm_fmic_catalog WHERE ${active}${prefilter} ORDER BY sku LIMIT $1 OFFSET $2
   ) SELECT c.sku,c.name,c.proposed_gross::text price,c.data->>'ean' ean,
   COALESCE(NULLIF(trim(c.data->>'brand'),''),NULLIF(trim(d.brand),''),'') brand,
   array_to_string(c.target_category,' > ') category,CASE WHEN d.published THEN d.description END description,
   CASE WHEN $3::boolean AND NOT coalesce(d.published,false) THEN d.description END draft,c.data->>'mpn' mpn,
   (SELECT img.url FROM jsonb_array_elements_text(c.data->'images') WITH ORDINALITY img(url,pos)
    JOIN rpm_fmic_image_audit a ON a.url=img.url AND a.status='ok' ORDER BY img.pos LIMIT 1) image
   FROM batch c LEFT JOIN rpm_fmic_product_descriptions d ON d.sku=c.sku ORDER BY c.sku`,mode==='xml'?[5001,0,false]:[size,(page-1)*size,true]);
  if(result.rows.length>5000)return NextResponse.json({error:"Ponad 5000 kandydatów. Wymagany podział XML."},{status:409,headers});
  const rows:Draft[]=result.rows.map(r=>{
   const name=storefrontName(r.sku,r.name);
   return {sku:r.sku,name,price:r.price,ean:(r.ean||'').trim(),brand:merchantBrand(r.brand,r.sku,r.name),category:r.category||'',
    image:realImages(r.image?[r.image]:[])[0]||'',description:plainText(reviewedCopy(r.sku,name,r.description||'')),
    link:new URL(productPath(name,r.sku),origin).href,collision:manual.has(r.sku)};
  });
  const xml=mode==='xml';
  const checks=xml?[]:draftChecks(result.rows);
  const publishedChecks=xml?[]:draftChecks(result.rows.map(r=>({sku:r.sku,mpn:r.mpn,draft:r.description})));
  const content=xml?draftXml(rows):JSON.stringify(rows.map((r,i)=>({sku:r.sku,name:r.name,descriptionStatus:descriptionStatus(r.description,checks[i]!==undefined),draftWarnings:checks[i],publishedWarnings:publishedChecks[i],issues:issues(r)})),null,2);
  return new Response(content,{headers:{...headers,'Content-Type':xml?'application/xml; charset=utf-8':'application/json; charset=utf-8',
   'Content-Disposition':'attachment; filename="fmic-review-'+page+(xml?'.xml':'.json')+'"'}});
 }catch{return NextResponse.json({error:'Odczyt katalogu nie powiódł się.'},{status:503,headers})}
}
)::int malformed_ean,
    count(*) FILTER(WHERE coalesce(trim(c.data->>'ean'),'')='')::int no_ean,
    count(*) FILTER(WHERE c.data->>'rpm_photo_approved'='true')::int recovered,
    count(*) FILTER(WHERE NOT coalesce(d.published,false) OR trim(d.description)='')::int unpublished,
    count(*) FILTER(WHERE d.published AND length(trim(d.description)) NOT BETWEEN 120 AND 5000)::int lengths,
    count(*) FILTER(WHERE d.published AND strpos(d.description,c.sku)=0)::int no_code
    FROM (SELECT * FROM rpm_fmic_catalog WHERE ${active}) c LEFT JOIN rpm_fmic_product_descriptions d USING(sku)`)).rows[0];
   return NextResponse.json({...stats,size,pages:Math.ceil(stats.total/size)},{headers});
  }
  if(mode==='editorial'){
   const result=await db.query(`SELECT sku,name FROM rpm_fmic_catalog WHERE ${active} AND sku=ANY($1::text[]) ORDER BY sku`,[suggestions.map(r=>r.sku)]);
   return NextResponse.json(result.rows.flatMap(r=>{
    const draft=suggestion(r.sku,r.name);
    return draft?[{sku:r.sku,name:r.name,...draft}]:[];
   }),{headers});
  }
  if(mode==='photos'){
   const rows=await db.query(`SELECT sku,name FROM rpm_fmic_catalog WHERE ${active} AND coalesce(jsonb_array_length(data->'images'),0)=0 ORDER BY (name ILIKE '%przewody hamulcowe HEL%'),sku LIMIT 25 OFFSET $1`,[(page-1)*25]);
   return NextResponse.json(rows.rows,{headers});
  }
  const manual=new Set((await getCatalog()).map(p=>p.sku));
  const prefilter=mode==='xml'?` AND (data->>'ean') ~ '^[0-9]{8,14}$'
   AND EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=rpm_fmic_catalog.sku AND d.published AND (trim(d.brand)<>'' OR coalesce(trim(data->>'brand'),'')<>'' OR rpm_fmic_catalog.sku LIKE 'FP-%' OR rpm_fmic_catalog.sku LIKE 'FMICPRO-%' OR rpm_fmic_catalog.sku LIKE 'ECU-SET%' OR rpm_fmic_catalog.name ILIKE 'MENZERNA %' OR rpm_fmic_catalog.sku LIKE 'TS-%' OR rpm_fmic_catalog.sku LIKE '%-BOS'))
   AND EXISTS(SELECT 1 FROM jsonb_array_elements_text(data->'images') i(url) JOIN rpm_fmic_image_audit a ON a.url=i.url AND a.status='ok')`:'';
  const result=await db.query(`WITH batch AS MATERIALIZED (
    SELECT * FROM rpm_fmic_catalog WHERE ${active}${prefilter} ORDER BY sku LIMIT $1 OFFSET $2
   ) SELECT c.sku,c.name,c.proposed_gross::text price,c.data->>'ean' ean,
   COALESCE(NULLIF(trim(c.data->>'brand'),''),NULLIF(trim(d.brand),''),'') brand,
   array_to_string(c.target_category,' > ') category,CASE WHEN d.published THEN d.description END description,
   CASE WHEN $3::boolean AND NOT coalesce(d.published,false) THEN d.description END draft,c.data->>'mpn' mpn,
   (SELECT img.url FROM jsonb_array_elements_text(c.data->'images') WITH ORDINALITY img(url,pos)
    JOIN rpm_fmic_image_audit a ON a.url=img.url AND a.status='ok' ORDER BY img.pos LIMIT 1) image
   FROM batch c LEFT JOIN rpm_fmic_product_descriptions d ON d.sku=c.sku ORDER BY c.sku`,mode==='xml'?[5001,0,false]:[size,(page-1)*size,true]);
  if(result.rows.length>5000)return NextResponse.json({error:"Ponad 5000 kandydatów. Wymagany podział XML."},{status:409,headers});
  const rows:Draft[]=result.rows.map(r=>{
   const name=storefrontName(r.sku,r.name);
   return {sku:r.sku,name,price:r.price,ean:(r.ean||'').trim(),brand:merchantBrand(r.brand,r.sku,r.name),category:r.category||'',
    image:realImages(r.image?[r.image]:[])[0]||'',description:plainText(reviewedCopy(r.sku,name,r.description||'')),
    link:new URL(productPath(name,r.sku),origin).href,collision:manual.has(r.sku)};
  });
  const xml=mode==='xml';
  const checks=xml?[]:draftChecks(result.rows);
  const content=xml?draftXml(rows):JSON.stringify(rows.map((r,i)=>({sku:r.sku,name:r.name,descriptionStatus:descriptionStatus(r.description,checks[i]!==undefined),draftWarnings:checks[i],issues:issues(r)})),null,2);
  return new Response(content,{headers:{...headers,'Content-Type':xml?'application/xml; charset=utf-8':'application/json; charset=utf-8',
   'Content-Disposition':'attachment; filename="fmic-review-'+page+(xml?'.xml':'.json')+'"'}});
 }catch{return NextResponse.json({error:'Odczyt katalogu nie powiódł się.'},{status:503,headers})}
}
