import {getDbPool} from './db';
import {setupWebResearch} from './web-product-research';
import {researchConfigured,researchQuotaExhausted,searchResearchLeads,SearchQuotaReached,SearchProviderError} from './web-product-research-search';
import {setupEnrichment} from './fmic-enrichment';
import {visibleCatalog} from './fmic-category-membership';
import {allCandidates} from './motolab-build-plan';
import type {TechnicalField} from './fmic-technical';
type Row={sku:string;name:string;mpn:string;brand:string;category:string[]};
type Obj=Record<string,unknown>;
const obj=(x:unknown):Obj|null=>x!==null&&typeof x==='object'&&!Array.isArray(x)?x as Obj:null;
const str=(x:unknown)=>typeof x==='string'?x.trim():typeof x==='number'&&Number.isFinite(x)?String(x):'';
const identity=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
const brandOf=(row:Row)=>row.brand||(([[/\bdeatschwerks\b/i,'DeatschWerks'],[/\becumaster\b/i,'ECUMaster'],[/\bpulsar\b/i,'Pulsar'],[/\bturbosmart\b/i,'Turbosmart'],[/\bacl\b/i,'ACL'],[/\bking racing\b/i,'King Racing'],[/\bk1\b/i,'K1'],[/\bcometic\b/i,'Cometic'],[/\bwiseco\b/i,'Wiseco'],[/\barp\b/i,'ARP'],[/\bfmic\.pro\b/i,'FMIC.Pro']] as [RegExp,string][]).find(([re])=>re.test(row.name))?.[1]||'');
// Only explicit manufacturer properties, not guessed values from prose or SEO text.
const fieldDefinitions:Record<string,[string,string]>={
 'nominal flow':['pump_flow','Wydajność nominalna'],'fuel pump flow':['pump_flow','Wydajność pompy'],'flow rate':['flow','Przepływ'],
 'compressor inlet diameter':['compressor_inlet','Wlot muszli ssącej'],
 'compressor outlet diameter':['compressor_outlet','Wylot muszli ssącej'],
 'turbine a/r':['ar','A/R'],'turbine housing a/r':['ar','A/R'],
 'turbine inlet flange':['turbine_inlet','Flansza turbiny'],
 'turbine outlet flange':['turbine_outlet','Wylot turbiny'],
 'rod length':['rod_length','Długość korbowodu'],'center to center length':['rod_length','Długość między osiami'],
 'wrist pin diameter':['pin_diameter','Średnica sworznia'],'big end bore':['big_end_bore','Średnica stopy'],
 'piston bore':['piston_bore','Średnica tłoka'],'compression height':['compression_height','Wysokość kompresyjna'],
 'compression ratio':['compression','Stopień sprężania'],'bore diameter':['bore_diameter','Średnica otworu'],
 'throttle diameter':['throttle_diameter','Średnica przepustnicy'],
 'injector port diameter':['injector_port_diameter','Średnica gniazda wtryskiwacza'],
 'engine application':['engine_application','Zastosowanie silnikowe'],
 'clutch diameter':['clutch_diameter','Średnica sprzęgła'],'spline count':['spline_count','Liczba zębów wieloklinu'],
 'pressure range':['pressure_range','Zakres ciśnienia'],'temperature range':['temperature_range','Zakres temperatur'],
 'thread size':['thread_size','Gwint'],'pack quantity':['pack_quantity','Liczba sztuk w opakowaniu']
};
export function extractWebFields(html:string,row:Row):TechnicalField[]{
 const expectedBrand=brandOf(row);
 if(!row.mpn||!expectedBrand)return [];
 const products:Obj[]=[];
 function visit(x:unknown,depth=0){
  if(depth>10||products.length>100)return;
  if(Array.isArray(x)){for(const a of x.slice(0,200))visit(a,depth+1);return}
  const n=obj(x);if(!n)return;
  if(n['@type']==='Product'||Array.isArray(n['@type'])&&n['@type'].includes('Product'))products.push(n);
  for(const key of ['@graph','mainEntity','hasVariant'])if(n[key])visit(n[key],depth+1);
 }
 for(const m of html.matchAll(/<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)){try{visit(JSON.parse(m[1]))}catch{}}
 const matches=products.filter(p=>identity(str(p.mpn))===identity(row.mpn)&&identity(str(typeof p.brand==='string'?p.brand:obj(p.brand)?.name))===identity(expectedBrand));
 if(matches.length!==1)return [];
 const values=new Map<string,TechnicalField>();
 const conflicts=new Set<string>();
 const p=matches[0];
 for(const item of Array.isArray(p.additionalProperty)?p.additionalProperty.slice(0,100):[]){
  const prop=obj(item);if(!prop)continue;
  const def=fieldDefinitions[identity(str(prop.name))];if(!def)continue;
  const raw=str(prop.value),unit=str(prop.unitText);
  if(!raw||raw.length>100||unit.length>20||/[<>\r\n]/.test(raw+unit))continue;
  const value=raw+(unit&&!raw.toLowerCase().endsWith(unit.toLowerCase())?' '+unit:'');
  if(values.has(def[0])&&values.get(def[0])?.value!==value)conflicts.add(def[0]);
  values.set(def[0],{key:def[0],label:def[1],value});
 }
 return [...values.values()].filter(f=>!conflicts.has(f.key));
}
// The operator must explicitly authorize manufacturer hosts for automated retrieval.
// No FMIC hosts, arbitrary URLs, redirects, or access-control workarounds.
const allowedHosts=()=>new Set((process.env.RPM_RESEARCH_ALLOWED_HOSTS??'').split(',').map(s=>s.trim().toLowerCase()).filter(s=>/^[a-z0-9][a-z0-9.-]+\.[a-z]{2,}$/.test(s)&&!/(^|\.)fmic\.(pl|eu)$/.test(s)));
function safeUrl(raw:string,allowed:Set<string>){
 try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&allowed.has(u.hostname)?u:null}catch{return null}
}
// Match the official host to the actual brand, not merely the fetch allowlist.
const officialDomains:Record<string,string[]>={deatschwerks:['deatschwerks.com'],ecumaster:['ecumaster.com','www.ecumaster.com'],pulsar:['pulsarturbo.com','www.pulsarturbo.com'],turbosmart:['turbosmart.com','www.turbosmart.com']};
export function isOfficialManufacturer(host:string,brand:string){return (officialDomains[identity(brand)]??[]).includes(host.toLowerCase())}
const agent='RPMCustomResearch';
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function fetchText(url:URL,max:number){
 const r=await fetch(url,{headers:{'User-Agent':agent},redirect:'error',signal:AbortSignal.timeout(20000),cache:'no-store'});
 if(!r.ok||!r.body)throw Error('HTTP '+r.status);
 const reader=r.body.getReader(),dec=new TextDecoder();let size=0,out='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max)throw Error('Response limit');out+=dec.decode(value,{stream:true})}return out+dec.decode()}finally{await reader.cancel().catch(()=>{});reader.releaseLock()}
}
// Conservative robots handling: skip any matching disallow, and skip on an
// unavailable policy or unsupported directives. Host authorization is separate.
async function allowedByRobots(url:URL){
 let robots:string;try{robots=await fetchText(new URL('/robots.txt',url.origin),128*1024)}catch{return false}
 let applies=false,seenRule=false;
 for(const raw of robots.split(/\r?\n/)){
  const line=raw.split('#')[0].trim();
  const i=line.indexOf(':');if(i<0)continue;
  const key=line.slice(0,i).trim().toLowerCase(),value=line.slice(i+1).trim();
  if(key==='user-agent'){if(seenRule){applies=false;seenRule=false}applies=applies||value==='*'||agent.toLowerCase().includes(value.toLowerCase());continue}
  seenRule=true;
  if(applies&&key==='crawl-delay'&&Number(value)>0)return false;
  if(applies&&key==='disallow'&&value){
   if(/[*$]/.test(value))return false;
   if((url.pathname+url.search).startsWith(value))return false;
  }
 }
 return true;
}
const priorities=[...new Set(Object.values(allCandidates).map(c=>c.sku))];
const runtime=globalThis as typeof globalThis & {rpmResearchRunning?:boolean};
export function startWebResearchWorker(){
 if(runtime.rpmResearchRunning||!researchConfigured()||!allowedHosts().size)return;
 runtime.rpmResearchRunning=true;
 void (async()=>{
 const db=getDbPool();
 await setupEnrichment();await setupWebResearch();
 while(true){
  let client:import('pg').PoolClient|undefined,locked=false,delay=15000;
  try{
   client=await db.connect();
   locked=!!(await client.query('SELECT pg_try_advisory_lock(27391,12) AS acquired')).rows[0]?.acquired;
   if(locked){
    const control=(await client.query('SELECT enabled FROM rpm_web_research_control WHERE id=1')).rows[0];
    if(!control?.enabled){
     await client.query("UPDATE rpm_web_research_control SET heartbeat=NOW(),stage='paused',active_sku=NULL WHERE id=1");
     delay=5000;
    }else if(await researchQuotaExhausted(client)){
     await client.query("UPDATE rpm_web_research_control SET heartbeat=NOW(),stage='quota',active_sku=NULL,last_error=$1 WHERE id=1",['Monthly research budget exhausted']);
     delay=60000;
    }else{
    await client.query("UPDATE rpm_web_research_control SET heartbeat=NOW(),stage='queue',active_sku=NULL WHERE id=1");
    const row=(await client.query<Row>(`SELECT c.sku,c.name,COALESCE(c.data->>'mpn','') AS mpn,COALESCE(c.data->>'brand','') AS brand,c.target_category AS category
     FROM rpm_fmic_catalog c LEFT JOIN rpm_web_product_research w USING(sku)
     LEFT JOIN rpm_fmic_product_descriptions d USING(sku)
     WHERE ${visibleCatalog.replaceAll('mapping_status','c.mapping_status').replaceAll('target_category','c.target_category').replaceAll("data->","c.data->")} AND c.available AND c.proposed_gross>0
     AND COALESCE(c.data->>'mpn','')<>'' AND (w.sku IS NULL OR w.catalog_name<>c.name OR w.mpn<>c.data->>'mpn' OR (w.status<>'published' AND w.retry_after<=NOW()))
     ORDER BY (c.sku=ANY($1::text[])) DESC,(c.target_category[1] IN ('Silnik i turbo','Układ paliwowy','Układ dolotowy','Elektronika','Układ chłodzenia','Układ wydechowy','Napęd i zawieszenie')) DESC,(d.sku IS NULL OR NOT d.published OR d.description='') DESC,c.sku LIMIT 1`,[priorities])).rows[0];
    if(!row)delay=60000;
    else{
     await client.query("UPDATE rpm_web_research_control SET heartbeat=NOW(),active_sku=$1,stage='search',last_error=NULL WHERE id=1",[row.sku]);
     const leads=await searchResearchLeads(client,'"'+row.mpn+'" '+brandOf(row)+' '+row.name+' technical specifications',allowedHosts());
     const found=new Map<string,TechnicalField>(),conflicts=new Set<string>(),manufacturer=new Map<string,TechnicalField>(),manufacturerConflicts=new Set<string>(),sources:{label:string;url:string;scope:string}[]=[];
     for(const lead of leads.slice(0,3)){
      const page=safeUrl(lead.url,allowedHosts());if(!page)continue;
      try{
       if(!(await client.query('SELECT enabled FROM rpm_web_research_control WHERE id=1')).rows[0]?.enabled)break;
       await client.query("UPDATE rpm_web_research_control SET heartbeat=NOW(),stage=$1 WHERE id=1",['source: '+page.hostname]);
       if(!await allowedByRobots(page))continue;
       await sleep(2500);
       const fields=extractWebFields(await fetchText(page,2*1024*1024),row);
       const official=isOfficialManufacturer(page.hostname,brandOf(row));
       if(fields.length)sources.push({label:page.hostname,url:page.href,scope:official?'Oficjalny producent — zgodny MPN i marka':'Źródło zewnętrzne — zgodny MPN i marka'});
       const map=official?manufacturer:found,disagreements=official?manufacturerConflicts:conflicts;
       for(const f of fields){if(map.has(f.key)&&map.get(f.key)?.value!==f.value)disagreements.add(f.key);map.set(f.key,f)}
      }catch(e){console.warn('Research page skipped',page.hostname,String(e).slice(0,100))}
     }
     const manufacturerFields=[...manufacturer.values()].filter(f=>!manufacturerConflicts.has(f.key));
     const fields=[...found.values()].filter(f=>!conflicts.has(f.key)&&!manufacturer.has(f.key)).concat(manufacturerFields);
     const description=fields.length?row.name+'. '+fields.map(f=>f.label+': '+f.value).join('; ')+'.':'';
     await client.query(`INSERT INTO rpm_web_product_research(sku,catalog_name,mpn,brand,status,data,leads,retry_after)
      VALUES($1,$2,$3,$4,$5,$6,$7,NOW()+CASE WHEN $5='published' THEN interval '60 days' ELSE interval '14 days' END)
      ON CONFLICT(sku) DO UPDATE SET catalog_name=EXCLUDED.catalog_name,mpn=EXCLUDED.mpn,brand=EXCLUDED.brand,status=EXCLUDED.status,data=EXCLUDED.data,leads=EXCLUDED.leads,checked_at=NOW(),retry_after=EXCLUDED.retry_after
      WHERE rpm_web_product_research.status<>'published' OR EXCLUDED.status='published' OR rpm_web_product_research.catalog_name<>EXCLUDED.catalog_name OR rpm_web_product_research.mpn<>EXCLUDED.mpn`,[row.sku,row.name,row.mpn,brandOf(row),fields.length?'published':'no_match',JSON.stringify({description,fields,manufacturerFields,sources,conflicts:[...new Set([...conflicts,...manufacturerConflicts])]}),JSON.stringify(leads)]);
     await client.query("UPDATE rpm_web_research_control SET processed=processed+1,heartbeat=NOW(),stage=$1 WHERE id=1",[fields.length?'published':'no_match']);
    }
    }
   }
   }catch(e){
   const quota=e instanceof SearchQuotaReached;
   const stop=e instanceof SearchProviderError&&[401,403,432,433].includes(e.status);
   if(!quota)console.warn('Web research worker',String(e).slice(0,200));
   delay=quota?60000:e instanceof SearchProviderError&&e.status===429?300000:60000;
   if(client&&locked)await client.query("UPDATE rpm_web_research_control SET heartbeat=NOW(),stage=$1,last_error=$2,enabled=CASE WHEN $3 THEN false ELSE enabled END WHERE id=1",[quota?'quota':stop?'paused':'error',String(e).slice(0,200),stop]).catch(()=>{});
  }
  finally{if(client){if(locked)await client.query('SELECT pg_advisory_unlock(27391,12)').catch(()=>{});client.release()}}
  await sleep(delay);
 }
 })().catch(e=>console.error('Web research stopped',String(e).slice(0,200))).finally(()=>{runtime.rpmResearchRunning=false});
}
