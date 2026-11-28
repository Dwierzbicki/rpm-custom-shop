// Read-only local-first research queue for Power Builder. No supplier requests.
import {Pool} from 'pg';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const roots=['Silnik i turbo','Układ dolotowy','Układ paliwowy','Układ chłodzenia','Elektronika','Układ wydechowy','Napęd i zawieszenie'];
const paths=[
 ['Silnik i turbo','Turbosprężarki','Turbosprężarki tuningowe'],
 ['Silnik i turbo','Kute korbowody'],['Silnik i turbo','Kute tłoki'],['Silnik i turbo','Panewki'],['Silnik i turbo','Śruby i szpilki ARP'],['Silnik i turbo','Uszczelki głowicy i silnika'],['Silnik i turbo','Rozrząd','Wałki rozrządu'],['Silnik i turbo','Elementy głowicy','Zawory'],['Silnik i turbo','Elementy głowicy','Talerzyki i sprężynki'],['Silnik i turbo','Tuleje i pierścienie tłokowe','Pierścienie tłokowe'],
 ['Układ dolotowy','Kolektory ssące'],['Układ dolotowy','Przepustnice'],['Układ dolotowy','Blow off','Blow offy uniwersalne'],['Układ dolotowy','Filtry powietrza','Filtry stożkowe'],['Układ dolotowy','Intercooler','Uniwersalne'],['Układ dolotowy','Oil catch tank'],['Układ dolotowy','MBC i akcesoria'],
 ['Układ paliwowy','Listwy paliwowe'],['Układ paliwowy','Wtryskiwacze','Wtryskiwacze uniwersalne'],['Układ paliwowy','Wtryskiwacze','Wtryskiwacze dedykowane'],['Układ paliwowy','Pompy paliwa','Uniwersalne pompy paliwa'],['Układ paliwowy','Regulatory ciśnienia paliwa','Regulatory ciśnienia paliwa'],
 ['Układ chłodzenia','Chłodnice oleju','Uniwersalne'],['Układ chłodzenia','Chłodnice wody'],['Układ chłodzenia','Wentylatory','Ssące'],['Układ chłodzenia','Wentylatory','Tłoczące'],
 ['Elektronika','Ecumaster','Ecumaster EMU, DET3 i PMU'],['Elektronika','Ecumaster','Czujniki i akcesoria'],['Elektronika','Zestawy AFR'],['Elektronika','Zawory EBC i N75','Zawory'],
 ['Układ wydechowy','Wastegate','Zawory Wastegate'],['Układ wydechowy','Termoizolacja','Koce i osłony termiczne'],
 ['Napęd i zawieszenie','Sprzęgło','Zestawy sprzęgła'],['Napęd i zawieszenie','Sprzęgło','Koła zamachowe']
];
const enginePattern='(m50|m52|m54|2jz)';
const engineSpecific=new Set(['Kute korbowody','Kute tłoki','Panewki','Śruby i szpilki ARP','Uszczelki głowicy i silnika','Wałki rozrządu','Zawory','Talerzyki i sprężynki','Pierścienie tłokowe','Kolektory ssące','Listwy paliwowe','Wtryskiwacze dedykowane','Zestawy sprzęgła','Koła zamachowe']);
const focused=['FP-INTK-M50','FP-INTK-2JZGE','FP-INTK-2JZGTE','FMICPRO-INTAKE-32','FMICPRO-INTAKE-45','ACL-6B1490H-STD','K1-305AX17140','FTWL_HSM54','USA-DW-9-201-1031','USA-DW-9-301-1031','SEN-IAT','SEN-ECU-EGT','ECU-1T1CZU0003'];
const max=Number(process.env.RPM_RESEARCH_LIMIT??'25');
if(!Number.isInteger(max)||max<1||max>500)throw Error('RPM_RESEARCH_LIMIT must be 1..500');
const online=process.argv.includes('--search');
if(online&&!process.env.BRAVE_SEARCH_API_KEY)throw Error('Search requires BRAVE_SEARCH_API_KEY; no requests were sent');
if(online&&max>50)throw Error('Online batch limited to 50 searches');
if(!process.env.DATABASE_URL)throw Error('DATABASE_URL missing');
const db=new Pool({connectionString:process.env.DATABASE_URL,max:1,ssl:process.env.DATABASE_SSL==='require'?{rejectUnauthorized:true}:undefined});
const output=resolve(process.env.RPM_RESEARCH_OUTPUT??'research-output');
const hasFields="CASE WHEN jsonb_typeof(d.technical->'fields')='array' THEN jsonb_array_length(d.technical->'fields')>0 ELSE false END";
const visible="c.mapping_status IN ('exact','normalized','manual')";
const columns="c.sku,c.name,c.target_category,c.data->>'brand' AS brand,c.data->>'url' AS supplier_url,coalesce(d.description,e.data->>'description','') AS description,d.technical";
let rows,coverage;
try{
 await db.query('BEGIN READ ONLY');
 coverage=(await db.query("SELECT c.target_category[1] AS category,count(*)::int AS products,count(*) FILTER (WHERE length(trim(coalesce(d.description,'')))>0)::int AS descriptions,count(*) FILTER (WHERE "+hasFields+")::int AS structured FROM rpm_fmic_catalog c LEFT JOIN rpm_fmic_product_descriptions d USING(sku) WHERE "+visible+" AND c.available AND c.target_category[1]=ANY($1::text[]) GROUP BY 1 ORDER BY 1",[roots])).rows;
 rows=(await db.query("SELECT "+columns+" FROM rpm_fmic_catalog c LEFT JOIN rpm_fmic_product_descriptions d USING(sku) LEFT JOIN rpm_fmic_enrichment e USING(sku) WHERE "+visible+" AND c.available AND c.proposed_gross>0 AND (c.sku=ANY($1::text[]) OR (c.target_category IN (SELECT ARRAY(SELECT jsonb_array_elements_text(p.path)) FROM jsonb_array_elements($2::jsonb) p(path)) AND (NOT (c.target_category[cardinality(c.target_category)]=ANY($3::text[])) OR c.name~*$4))) ORDER BY (c.sku=ANY($1::text[])) DESC,c.sku",[focused,JSON.stringify(paths),[...engineSpecific],enginePattern])).rows;
 await db.query('COMMIT');
}finally{await db.end()}
const fieldsFor=(row)=>{
 const path=row.target_category.join('/');
 if(path.includes('Turbosprężarki'))return ['model','rated_ps','turbine_ar','flange','wastegate','compressor_inlet_mm','compressor_map'];
 if(path.includes('Korbowody')||path.includes('korbowody'))return ['engine_codes','length_mm','pin_mm','big_end_mm','pack_size'];
 if(path.includes('tłoki'))return ['engine_codes','bore_mm','compression_height_mm','pin_mm','dish_cc','pack_size'];
 if(path.includes('Panewki'))return ['engine_codes','bearing_type','size','pack_size'];
 if(path.includes('sprzęgła')||path.includes('zamachowe'))return ['vehicle_application','gearbox','diameter_mm','spline','torque_nm','kit_contents'];
 if(path.includes('Pompy paliwa'))return ['flow_lph','test_pressure_bar','fuel_compatibility','flow_curve','installation'];
 if(path.includes('Wtryskiwacze'))return ['flow_cc','test_pressure_bar','fuel_compatibility','connector','length_mm','pack_size'];
 if(path.includes('Kolektory ssące'))return ['engine_codes','head_variant','throttle_mm','rail_included','throttle_included','injector_port_mm','chassis'];
 if(path.includes('Ecumaster'))return ['model','included_sensors','inputs','outputs','calibration'];
 return ['application','dimensions','kit_contents','manufacturer_part_number'];
};
// Existing descriptions are retained as evidence, not marked verified just because they exist.
const queue=rows.map(row=>({sku:row.sku,name:row.name,brand:row.brand||null,category:row.target_category,localDescription:row.description||null,localTechnical:row.technical??null,requiredFields:fieldsFor(row),status:'review-local-first',priority:focused.includes(row.sku)?1:2}));
await mkdir(output,{recursive:true});
await writeFile(resolve(output,'coverage.json'),JSON.stringify({createdAt:new Date().toISOString(),coverage,queueSize:queue.length},null,2));
await writeFile(resolve(output,'queue.jsonl'),queue.map(x=>JSON.stringify(x)).join('\n')+'\n');
console.log(JSON.stringify({coverage,queueSize:queue.length,output,online},null,2));
if(!online)process.exit(0);
// Explicitly opt-in, bounded search only. URLs and snippets are unverified leads,
// not authoritative facts. No page crawling, no bypassing blocks, no publication.
// Explicit SKU selection permits research of partial local records after review.
// Without it, start with products that have no local evidence at all.
const selected=new Set((process.env.RPM_RESEARCH_SKUS??'').split(',').map(s=>s.trim()).filter(Boolean));
const batch=queue.filter(row=>selected.size?selected.has(row.sku):!row.localDescription&&!row.localTechnical).slice(0,max);
const leads=[];
for(const row of batch){
 const url=new URL('https://api.search.brave.com/res/v1/web/search');
 url.searchParams.set('q',row.sku+' '+row.name+' technical specifications manufacturer');
 url.searchParams.set('count','5');
 const r=await fetch(url,{headers:{'Accept':'application/json','X-Subscription-Token':process.env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(20000)});
 if(!r.ok){console.error('Search provider HTTP '+r.status+'; stopped');break}
 const data=await r.json();
 leads.push({sku:row.sku,query:url.searchParams.get('q'),checkedAt:new Date().toISOString(),status:'unverified-leads',sources:(data.web?.results??[]).slice(0,5).map(x=>({url:x.url,title:x.title}))});
 await writeFile(resolve(output,'search-leads.json'),JSON.stringify(leads,null,2));
 await new Promise(r=>setTimeout(r,1500));
}
console.log('Research leads saved: '+leads.length);
