import type {PoolClient} from 'pg';
import {verifiedSupplierIdentitySql} from './fmic-description-publication';
import {parseProductTechnical} from './fmic-technical';

type Query=Pick<PoolClient,'query'>;
type CachedRow={sku:string;name:string;target_category:string[]|null;description:string;brand:string};
export async function recoverLocalDescriptions(db:Query,limit=25){
 if(!Number.isSafeInteger(limit)||limit<1||limit>50)throw Error('Limit 1–50 produktów');
 // No network access, no changes to queue control, no publication and no
 // overwriting even an intentionally empty existing description.
 const selected=await db.query<CachedRow>(`SELECT c.sku,c.name,c.target_category,
 trim(e.data->>'description') AS description,left(trim(e.data->>'brand'),200) AS brand
 FROM rpm_fmic_catalog c JOIN rpm_fmic_enrichment e USING(sku)
 WHERE ${verifiedSupplierIdentitySql}
 AND NOT EXISTS(SELECT 1 FROM rpm_fmic_product_descriptions d WHERE d.sku=c.sku)
 ORDER BY c.available DESC,c.sku LIMIT $1`,[limit]);
 let saved=0;
 for(const row of selected.rows){
  const technical=parseProductTechnical(row.name,row.description,row.target_category??[],row.sku);
  const result=await db.query(`INSERT INTO rpm_fmic_product_descriptions(sku,description,brand,published,technical,publication_origin)
 SELECT c.sku,$2,$3,false,$4::jsonb,'local-recovery'
 FROM rpm_fmic_catalog c JOIN rpm_fmic_enrichment e USING(sku)
 WHERE c.sku=$1 AND c.name=$5 AND c.target_category IS NOT DISTINCT FROM $6::text[]
 AND trim(e.data->>'description')=$2 AND left(trim(e.data->>'brand'),200)=$3
 AND ${verifiedSupplierIdentitySql}
 ON CONFLICT(sku) DO NOTHING RETURNING sku`,[row.sku,row.description,row.brand,JSON.stringify(technical),row.name,row.target_category]);
  saved+=result.rowCount??0;
 }
 return {selected:selected.rows.length,saved};
}
export async function localDescriptionStats(db:Query){
 const result=await db.query(`SELECT
 count(*) FILTER(WHERE NULLIF(trim(e.data->>'description'),'') IS NOT NULL AND d.sku IS NULL)::int AS cached_unassigned,
 count(*) FILTER(WHERE ${verifiedSupplierIdentitySql} AND d.sku IS NULL)::int AS recoverable,
 count(*) FILTER(WHERE d.publication_origin='local-recovery' AND NOT d.published)::int AS recovered_drafts,
 count(*) FILTER(WHERE d.sku IS NULL AND NULLIF(trim(c.data->>'description'),'') IS NOT NULL)::int AS feed_description_available
 FROM rpm_fmic_catalog c LEFT JOIN rpm_fmic_enrichment e USING(sku)
 LEFT JOIN rpm_fmic_product_descriptions d USING(sku)`);
 const recent=await db.query("SELECT d.sku,c.name FROM rpm_fmic_product_descriptions d JOIN rpm_fmic_catalog c USING(sku) WHERE d.publication_origin='local-recovery' AND NOT d.published ORDER BY d.updated_at DESC,d.sku LIMIT 20");
 return {...result.rows[0],recent:recent.rows};
}
