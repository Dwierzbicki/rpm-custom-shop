import {getDbPool} from './db';
import {webResearchSeeds} from './web-product-research-seeds';
import type {TechnicalField} from './fmic-technical';
export type WebResearchData={description:string;fields:TechnicalField[];manufacturerFields?:TechnicalField[];sources:{label:string;url:string;scope:string}[]};
let setup:Promise<void>|undefined;
export function setupWebResearch(){
 if(!setup)setup=(async()=>{await getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_web_product_research (
 sku text PRIMARY KEY REFERENCES rpm_fmic_catalog(sku) ON DELETE CASCADE,
 catalog_name text NOT NULL,mpn text NOT NULL,brand text NOT NULL DEFAULT '',
 status text NOT NULL CHECK(status IN ('published','no_match','error')),
 data jsonb NOT NULL DEFAULT '{}'::jsonb,leads jsonb NOT NULL DEFAULT '[]'::jsonb,
 checked_at timestamptz NOT NULL DEFAULT NOW(),retry_after timestamptz NOT NULL DEFAULT NOW()
 ); CREATE INDEX IF NOT EXISTS rpm_web_product_research_retry ON rpm_web_product_research(retry_after,sku);
 CREATE TABLE IF NOT EXISTS rpm_web_research_control(id integer PRIMARY KEY CHECK(id=1),enabled boolean NOT NULL DEFAULT true,heartbeat timestamptz,active_sku text,stage text,last_error text,processed bigint NOT NULL DEFAULT 0); INSERT INTO rpm_web_research_control(id) VALUES(1) ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS rpm_web_research_usage(provider text NOT NULL,month date NOT NULL,used integer NOT NULL CHECK(used>=0),PRIMARY KEY(provider,month));`);
 for(const seed of webResearchSeeds){
  const fields=seed.fields.map(([key,label,value])=>({key,label,value}));
  const official='official' in seed&&seed.official===true;
  const data={description:seed.description,fields,manufacturerFields:official?fields:[],sources:[{label:seed.label,url:seed.source,scope:official?'Oficjalna dokumentacja producenta — dokładny numer produktu':'Dane produktu — sprawdzony numer katalogowy'}]};
  await getDbPool().query(`INSERT INTO rpm_web_product_research(sku,catalog_name,mpn,brand,status,data,retry_after)
  SELECT sku,name,data->>'mpn',$3,'published',$4::jsonb,NOW()+interval '60 days' FROM rpm_fmic_catalog
  WHERE sku=$1 AND name=$2 AND data->>'mpn'=$1
  ON CONFLICT(sku) DO NOTHING`,[seed.sku,seed.name,seed.brand,JSON.stringify(data)]);
 }
 })().catch(e=>{setup=undefined;throw e});
 return setup;
}
export async function publishedWebResearch(sku:string,name:string,mpn:string):Promise<WebResearchData|undefined>{
 await setupWebResearch();
 const q=await getDbPool().query("SELECT data FROM rpm_web_product_research WHERE sku=$1 AND catalog_name=$2 AND mpn=$3 AND status='published'",[sku,name,mpn]);
 return q.rows[0]?.data;
}
/** Only exact-variant, official manufacturer evidence can override FMIC specs.
 * Retailer evidence fills gaps; original source records remain immutable. */
export function fillWebResearch(technical:{intro:string;fields:TechnicalField[];warranty:string},description:string|undefined,web:WebResearchData){
 const normalize=(key:string)=>({flange:'turbine_inlet',turbine_ar:'ar',compressor_inlet_mm:'compressor_inlet',rated_ps:'power'} as Record<string,string>)[key]??key;
 const fields=[...technical.fields];
 for(const f of web.fields)if(f.value.trim()&&!fields.some(x=>normalize(x.key)===normalize(f.key)&&x.value.trim())){const i=fields.findIndex(x=>normalize(x.key)===normalize(f.key));if(i>=0)fields[i]=f;else fields.push(f)}
 for(const f of web.manufacturerFields??[]){
  if(!f.value.trim())continue;
  const i=fields.findIndex(x=>normalize(x.key)===normalize(f.key));
  if(i>=0)fields[i]=f;else fields.push(f);
 }
 const fallback=!description?.trim();
 return {description:fallback?web.description:description,technical:{...technical,intro:fallback&&!technical.intro.trim()?web.description:technical.intro,fields}};
}
