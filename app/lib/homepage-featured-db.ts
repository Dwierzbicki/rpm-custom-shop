import {getDbPool} from './db';
import {isFmicCatalogEnabled} from './fmic-catalog-access';
import {listingCategoryMembership,visibleCatalog} from './fmic-category-membership';
import {imageOrderSql,imageUsableSql} from './fmic-image-ranking';
import {cachedSearch} from './fmic-search-performance';
import {manualCategoryAliases} from '../category-routing';
import type {HomepageFeatured} from './homepage-settings';
import {curatedHomepageProducts} from './homepage-merchandise-db';

const paths=[manualCategoryAliases.Turbo,manualCategoryAliases.Intercoolery,['Układ wydechowy'],['Układ dolotowy'],manualCategoryAliases.Korbowody,manualCategoryAliases.Paliwo];
const excludedManifolds=manualCategoryAliases.Kolektory;
export type FeaturedItem={sku:string;name:string;brand:string|null;image:string|null;proposed_gross:string;category:string;configurable?:boolean};
type Item=FeaturedItem;
function shuffle<T>(rows:T[]):T[]{const result=[...rows];for(let i=result.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[result[i],result[j]]=[result[j],result[i]]}return result}

export async function readHomepageFeatured(featured:HomepageFeatured):Promise<FeaturedItem[]>{
  if(featured.mode==='manual')return curatedHomepageProducts(featured.skus);
  if(!isFmicCatalogEnabled())return [];
  // Sample a bounded pool per category every five minutes; each visit draws from it.
  const pools=await cachedSearch('homepage-featured-pools-v2',300000,async()=>{
   const db=getDbPool();
   const branches=paths.map((path,i)=>'SELECT '+i+' AS bucket, p.* FROM (SELECT sku,name,proposed_gross,data FROM rpm_fmic_catalog WHERE '+visibleCatalog+' AND '+listingCategoryMembership('$'+(i+1),path)+" AND NOT COALESCE(target_category[1:2]=$"+(paths.length+1)+"::text[],FALSE) AND available AND proposed_gross > 0 AND jsonb_typeof(data->'images')='array' AND jsonb_array_length(CASE WHEN jsonb_typeof(data->'images')='array' THEN data->'images' ELSE '[]'::jsonb END)>0 ORDER BY random() LIMIT 36) p");
   const sql='WITH candidates AS ('+branches.join(' UNION ALL ')+") SELECT c.bucket,c.sku,c.name,c.proposed_gross::text AS proposed_gross,COALESCE(NULLIF(trim(c.data->>'brand'),''),CASE WHEN e.source_url=c.data->>'url' AND e.data->>'sku'=c.sku AND e.data->>'name'=c.name THEN NULLIF(trim(e.data->>'brand'),'') END) AS brand, (SELECT img.url FROM jsonb_array_elements_text(c.data->'images') WITH ORDINALITY AS img(url,pos) LEFT JOIN rpm_fmic_image_audit a ON a.url=img.url WHERE "+imageUsableSql+" AND trim(img.url)<>'' ORDER BY "+imageOrderSql+" LIMIT 1) AS image FROM candidates c LEFT JOIN rpm_fmic_enrichment e ON e.sku=c.sku";
   const {rows}=await db.query(sql,[...paths,excludedManifolds]);
   return paths.map((path,i)=>rows.filter(row=>Number(row.bucket)===i&&row.image).map(row=>({sku:String(row.sku),name:String(row.name),brand:row.brand??null,image:String(row.image),proposed_gross:String(row.proposed_gross),category:path.at(-1)??''} as Item)));
  });
  const used=new Set<string>(),selected=new Map<number,Item>();
  // The narrower forged rod category chooses first; shared categories cannot duplicate a SKU.
  for(const i of [4,0,1,2,3,5]){const item=shuffle(pools[i]??[]).find(row=>!used.has(row.sku));if(item){used.add(item.sku);selected.set(i,item)}}
  return paths.flatMap((_,i)=>selected.has(i)?[selected.get(i)!]:[]);
}
