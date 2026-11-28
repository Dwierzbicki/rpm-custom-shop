import {getDbPool} from './db';
import type {TechnicalField} from './fmic-technical';
export type WebResearchData={description:string;fields:TechnicalField[];sources:{label:string;url:string;scope:string}[]};
let setup:Promise<void>|undefined;
export function setupWebResearch(){
 if(!setup)setup=(async()=>{await getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_web_product_research (
 sku text PRIMARY KEY REFERENCES rpm_fmic_catalog(sku) ON DELETE CASCADE,
 catalog_name text NOT NULL,mpn text NOT NULL,brand text NOT NULL DEFAULT '',
 status text NOT NULL CHECK(status IN ('published','no_match','error')),
 data jsonb NOT NULL DEFAULT '{}'::jsonb,leads jsonb NOT NULL DEFAULT '[]'::jsonb,
 checked_at timestamptz NOT NULL DEFAULT NOW(),retry_after timestamptz NOT NULL DEFAULT NOW()
 ); CREATE INDEX IF NOT EXISTS rpm_web_product_research_retry ON rpm_web_product_research(retry_after,sku);`);})().catch(e=>{setup=undefined;throw e});
 return setup;
}
export async function publishedWebResearch(sku:string,name:string,mpn:string):Promise<WebResearchData|undefined>{
 await setupWebResearch();
 const q=await getDbPool().query("SELECT data FROM rpm_web_product_research WHERE sku=$1 AND catalog_name=$2 AND mpn=$3 AND status='published'",[sku,name,mpn]);
 return q.rows[0]?.data;
}
/** FMIC fields and existing curated data win. Web research only fills missing keys. */
export function fillWebResearch(technical:{intro:string;fields:TechnicalField[];warranty:string},description:string|undefined,web:WebResearchData){
 const normalize=(key:string)=>({flange:'turbine_inlet',turbine_ar:'ar',compressor_inlet_mm:'compressor_inlet',rated_ps:'power'} as Record<string,string>)[key]??key;
 const fields=[...technical.fields];
 for(const f of web.fields)if(f.value.trim()&&!fields.some(x=>normalize(x.key)===normalize(f.key)))fields.push(f);
 const fallback=!description?.trim();
 return {description:fallback?web.description:description,technical:{...technical,intro:fallback&&!technical.intro.trim()?web.description:technical.intro,fields}};
}
