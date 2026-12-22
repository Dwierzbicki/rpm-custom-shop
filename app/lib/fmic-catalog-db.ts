import {getDbPool} from './db';
import {mapFmicProductCategory} from './fmic-category-mapping';

export type FmicRow={sku:string;name:string;source_price:string;proposed_gross:string;availability:'in stock'|'out of stock';category_path:string;category_paths?:string[];currency:'PLN';price_kind:'unknown';images:string[]};

export async function setupFmicCatalog(){
 await getDbPool().query(`CREATE TABLE IF NOT EXISTS rpm_fmic_catalog (
 sku TEXT PRIMARY KEY,
 name TEXT NOT NULL,
 source_price NUMERIC(12,2) NOT NULL CHECK(source_price>0),
 proposed_gross NUMERIC(12,2) NOT NULL CHECK(proposed_gross>0),
 available BOOLEAN NOT NULL,
 source_category TEXT NOT NULL,
 target_category TEXT[],
 mapping_status TEXT NOT NULL,
 data JSONB NOT NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 );
 CREATE TABLE IF NOT EXISTS rpm_fmic_price_changes (
 id BIGSERIAL PRIMARY KEY,
 sku TEXT NOT NULL,
 old_price NUMERIC(12,2) NOT NULL,
 new_price NUMERIC(12,2) NOT NULL,
 changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK(old_price<>new_price)
 );
 CREATE INDEX IF NOT EXISTS rpm_fmic_price_changes_sku_idx ON rpm_fmic_price_changes(sku,id DESC);
 CREATE TABLE IF NOT EXISTS rpm_fmic_settings (
 id INTEGER PRIMARY KEY CHECK(id=1),
 discount NUMERIC(5,2) NOT NULL CHECK(discount>=0 AND discount<100)
 );
 INSERT INTO rpm_fmic_settings(id,discount) VALUES(1,5) ON CONFLICT DO NOTHING;
 CREATE TABLE IF NOT EXISTS rpm_fmic_category_overrides (
 source_category TEXT PRIMARY KEY,
 target_category TEXT[] NOT NULL CHECK(cardinality(target_category)>0),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
 );
 CREATE INDEX IF NOT EXISTS rpm_fmic_catalog_category_idx ON rpm_fmic_catalog(source_category);
 CREATE INDEX IF NOT EXISTS rpm_fmic_catalog_mapping_idx ON rpm_fmic_catalog(mapping_status);`);
}

/** Internal import only; does not alter public catalog or infer purchase prices. */
export async function stageFmicBatch(rows:FmicRow[], db:Pick<ReturnType<typeof getDbPool>,'query'>=getDbPool()){
 if(!rows.length)return 0;
 if(rows.length>1000)throw new Error('Maximum batch size 1000');
 const payload=rows.map(row=>{
  if(!row.sku||!row.name||row.currency!=='PLN'||row.price_kind!=='unknown'||!['in stock','out of stock'].includes(row.availability)||!/^\d+\.\d{2}$/.test(row.source_price)||!/^\d+\.\d{2}$/.test(row.proposed_gross)||Number(row.proposed_gross)<=0)throw new Error('Invalid FMIC row');
  const match=mapFmicProductCategory(row.category_path,row.name,row.sku);
  return {...row,target_category:match.targetPath,mapping_status:match.status};
 });
 const result=await db.query(`WITH incoming AS (
  SELECT value AS x,greatest(0.01,round((value->>'source_price')::numeric*(100-s.discount)/100,2)) AS price
  FROM jsonb_array_elements($1::jsonb) CROSS JOIN rpm_fmic_settings s WHERE s.id=1
 ),
 recorded AS (
  INSERT INTO rpm_fmic_price_changes(sku,old_price,new_price)
  SELECT c.sku,c.source_price,(x->>'source_price')::numeric
  FROM incoming JOIN rpm_fmic_catalog c ON c.sku=x->>'sku'
  WHERE c.source_price<>(x->>'source_price')::numeric
 )
 INSERT INTO rpm_fmic_catalog(sku,name,source_price,proposed_gross,available,source_category,target_category,mapping_status,data)
 SELECT x->>'sku',x->>'name',(x->>'source_price')::numeric,price,x->>'availability'='in stock',x->>'category_path',COALESCE(o.target_category,ARRAY(SELECT jsonb_array_elements_text(x->'target_category'))),CASE WHEN o.source_category IS NOT NULL THEN 'manual' ELSE x->>'mapping_status' END,jsonb_set(x,'{proposed_gross}',to_jsonb(price::numeric(12,2)::text))
 FROM incoming
 LEFT JOIN rpm_fmic_category_overrides o ON o.source_category=x->>'category_path'
 WHERE TRUE
 ON CONFLICT(sku) DO UPDATE SET name=EXCLUDED.name,source_price=EXCLUDED.source_price,proposed_gross=EXCLUDED.proposed_gross,available=EXCLUDED.available,source_category=EXCLUDED.source_category,target_category=EXCLUDED.target_category,mapping_status=EXCLUDED.mapping_status,data=CASE
  WHEN rpm_fmic_catalog.data->>'rpm_photo_approved'='true'
   AND rpm_fmic_catalog.name=EXCLUDED.name
   AND rpm_fmic_catalog.data->>'url'=EXCLUDED.data->>'url'
   AND rpm_fmic_catalog.data->>'mpn' IS NOT DISTINCT FROM EXCLUDED.data->>'mpn'
   AND rpm_fmic_catalog.data->>'ean' IS NOT DISTINCT FROM EXCLUDED.data->>'ean'
   AND EXCLUDED.data->'images'='[]'::jsonb
  THEN EXCLUDED.data||jsonb_build_object('images',rpm_fmic_catalog.data->'images','rpm_photo_approved',true)
  ELSE EXCLUDED.data END,updated_at=NOW()`,[JSON.stringify(payload)]);
 return result.rowCount??0;
}
