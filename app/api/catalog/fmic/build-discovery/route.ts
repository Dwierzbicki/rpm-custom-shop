import {isFmicCatalogEnabled} from '../../../../lib/fmic-catalog-access';
import {NextResponse} from 'next/server';
import type {QueryResult,QueryResultRow} from 'pg';
import {imageOrderSql} from '../../../../lib/fmic-image-ranking';
import {getDbPool} from '../../../../lib/db';
import {visibleCatalog} from '../../../../lib/fmic-category-membership';
import {discoverPart,discoverExtraPart,extraDiscoveryPaths,compressorInletMm,discoverTurbo,turboDiscoveryCategory,discoverPiston,pistonDiscoveryCategory,pistonEngineVersions,engineDiscoveryPaths,discoverEnginePart,type DiscoveryRow} from '../../../../lib/power-builder-discovery';
export const runtime='nodejs';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
type DiscoveryQuery=<Row extends QueryResultRow=QueryResultRow>(sql:string,params:unknown[])=>Promise<QueryResult<Row>>;
async function quoteCandidates<T extends {sku:string;name:string}>(items:T[],query:DiscoveryQuery){
 const skus=[...new Set(items.map(p=>p.sku))];
 if(!skus.length)return {items,quotes:[]};
 const matched=await query("SELECT sku,name,proposed_gross,available,updated_at,(SELECT img.url FROM jsonb_array_elements_text(data->'images') WITH ORDINALITY AS img(url,pos) LEFT JOIN rpm_fmic_image_audit a ON a.url=img.url WHERE COALESCE(a.status,'pending') NOT IN ('blank','missing') ORDER BY "+imageOrderSql+" LIMIT 1) AS image FROM rpm_fmic_catalog WHERE sku=ANY($1::text[]) AND "+visibleCatalog,[skus]);
 const quotes=matched.rows.map(p=>({sku:p.sku,name:p.name,unitPrice:Number(p.proposed_gross),available:p.available===true,image:p.image,updatedAt:p.updated_at}));
 const current=new Set(quotes.filter(q=>q.available&&Number.isFinite(q.unitPrice)&&q.unitPrice>0).map(q=>q.sku+'|'+q.name));
 return {items:items.filter(p=>current.has(p.sku+'|'+p.name)),quotes};
}

export async function GET(request:Request){
 const started=performance.now();
 let dbMs=0;
 const query=async <Row extends QueryResultRow=QueryResultRow>(sql:string,params:unknown[])=>{
  const before=performance.now();
  try{return await getDbPool().query<Row>(sql,params)}
  finally{dbMs+=performance.now()-before}
 };
 const respond=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{
  ...headers,
  'Server-Timing':'discovery;dur='+(performance.now()-started).toFixed(1)+', db;dur='+dbMs.toFixed(1)
 }});
 if(!isFmicCatalogEnabled())return respond({error:'Katalog jeszcze niedostępny'},503);
 try{
  // Restrict discovery to a reviewed category; never accept arbitrary SQL or user keywords.
  const params=new URL(request.url).searchParams;
  const turboSku=params.get('turboSku');
  if(turboSku!==null){
   if(!/^[A-Za-z0-9._-]{1,120}$/.test(turboSku))return respond({error:'Nieprawidłowe SKU'},400);
   const result=await query<{technical:unknown;description:string|null}>("SELECT d.technical,d.description FROM rpm_fmic_catalog c JOIN rpm_fmic_product_descriptions d ON d.sku=c.sku WHERE c.sku=$1 AND c.available AND c.target_category=ARRAY['Silnik i turbo','Turbosprężarki','Turbosprężarki tuningowe'] LIMIT 1",[turboSku]);
   const row=result.rows[0];
   return respond({sku:turboSku,diameterMm:row?compressorInletMm(row.technical,row.description??''):null});
  }
  const slot=params.get('slot');
  if(slot==='turbo'){
   const raw=params.get('targetPs'),target=Number(raw);
   if(!raw||!Number.isFinite(target)||target<100||target>2500)return respond({error:'Nieprawidłowa moc docelowa'},400);
   // Scan the whole eligible category; never truncate by SKU before sizing.
   const rows=await query<DiscoveryRow>("SELECT sku,name,data->>'brand' AS brand,proposed_gross FROM rpm_fmic_catalog WHERE "+visibleCatalog+" AND available AND proposed_gross>0 AND target_category=$1::text[] ORDER BY sku",[turboDiscoveryCategory]);
   const items=rows.rows.flatMap(row=>{const part=discoverTurbo(row,target);return part?[part]:[]});
   return respond({...await quoteCandidates(items,query),scanned:rows.rows.length,targetPs:target});
  }
  if(slot==='engine-parts'){
   const version=params.get('version')??'';
   if(!(pistonEngineVersions as readonly string[]).includes(version))return respond({error:'Nieprawidłowy silnik'},400);
   const paths=[...new Map(Object.values(engineDiscoveryPaths).flat().map(p=>[p.join('/'),p])).values()];
   const rows=await query<DiscoveryRow & {target_category:string[]}>("SELECT sku,name,data->>'brand' AS brand,proposed_gross,target_category FROM rpm_fmic_catalog WHERE "+visibleCatalog+" AND available AND proposed_gross>0 AND target_category IN (SELECT ARRAY(SELECT jsonb_array_elements_text(p.path)) FROM jsonb_array_elements($1::jsonb) AS p(path)) ORDER BY sku",[JSON.stringify(paths)]);
   const items=rows.rows.flatMap(row=>Object.keys(engineDiscoveryPaths).flatMap(id=>{const part=discoverEnginePart(row,version,id,row.target_category);return part?[part]:[]}));
   return respond({...await quoteCandidates(items,query),scanned:rows.rows.length,version});
  }
  if(slot==='pistons'){
   const version=params.get('version')??'';
   if(!(pistonEngineVersions as readonly string[]).includes(version))return respond({error:'Nieprawidłowy silnik'},400);
   const rows=await query<DiscoveryRow>("SELECT sku,name,data->>'brand' AS brand,proposed_gross FROM rpm_fmic_catalog WHERE "+visibleCatalog+" AND available AND proposed_gross>0 AND target_category=$1::text[] ORDER BY sku",[pistonDiscoveryCategory]);
   const items=rows.rows.flatMap(row=>{const part=discoverPiston(row,version);return part?[part]:[]});
   return respond({...await quoteCandidates(items,query),scanned:rows.rows.length,version});
  }
  if(slot==='initial-extras'){
   // Fetch the reviewed categories once and classify each row into applicable slots.
   const ids=Object.keys(extraDiscoveryPaths);
   const paths=[...new Map(Object.values(extraDiscoveryPaths).flat().map(p=>[p.join('/'),p])).values()];
   const byPath=new Map<string,string[]>();
   for(const id of ids)for(const path of extraDiscoveryPaths[id]){
    const key=path.join('/');byPath.set(key,[...(byPath.get(key)??[]),id]);
   }
   const rows=await query<DiscoveryRow & {target_category:string[]}>("SELECT sku,name,data->>'brand' AS brand,proposed_gross,target_category FROM rpm_fmic_catalog WHERE "+visibleCatalog+" AND available AND proposed_gross>0 AND target_category IN (SELECT ARRAY(SELECT jsonb_array_elements_text(p.path)) FROM jsonb_array_elements($1::jsonb) AS p(path)) ORDER BY sku",[JSON.stringify(paths)]);
   const items=rows.rows.flatMap(row=>(byPath.get(row.target_category.join('/'))??[]).flatMap(id=>{const part=discoverExtraPart(row,row.target_category,id);return part?[part]:[]}));
   return respond({...await quoteCandidates(items,query),slots:ids,scanned:rows.rows.length});
  }
  if(slot&&!Object.hasOwn(extraDiscoveryPaths,slot))return respond({error:'Nieobsługiwana grupa'},400);
  const categories=slot?extraDiscoveryPaths[slot]:[['Układ dolotowy','Blow off','Blow offy uniwersalne'],['Układ paliwowy','Regulatory ciśnienia paliwa','Regulatory ciśnienia paliwa'],['Układ paliwowy','Filtry paliwa'],['Układ dolotowy','Intercooler','Uniwersalne']];
  const result=await query<DiscoveryRow & {target_category:string[]}>("SELECT c.sku,c.name,c.brand,c.target_category FROM jsonb_array_elements($1::jsonb) AS category(path) CROSS JOIN LATERAL (SELECT sku,name,data->>'brand' AS brand,target_category FROM rpm_fmic_catalog WHERE "+visibleCatalog+" AND available AND proposed_gross>0 AND target_category=ARRAY(SELECT jsonb_array_elements_text(category.path)) ORDER BY sku) AS c",[JSON.stringify(categories)]);
  const items=result.rows.flatMap(row=>{const candidate=slot?discoverExtraPart(row,row.target_category,slot):discoverPart(row,row.target_category);return candidate?[candidate]:[]});
  return respond({...await quoteCandidates(items,query),scanned:result.rows.length});
 }catch(e){console.error('Build discovery failed',e);return respond({error:'Nie udało się przeszukać katalogu'},503)}
}
