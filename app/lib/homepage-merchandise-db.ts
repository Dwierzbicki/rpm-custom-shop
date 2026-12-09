import {getCatalog} from './catalog-db';
import {catalogQuery} from './catalog-query-budget';
import {isFmicCatalogEnabled} from './fmic-catalog-access';
import {visibleCatalog,primaryCategory} from './fmic-category-membership';
import {imageOrderSql,imageUsableSql} from './fmic-image-ranking';
import {searchPatterns,searchConditions} from './fmic-search-performance';
import {matchesSearch} from './header-search';
import {manualCategoryPath} from '../category-routing';
export type HomepageProduct={sku:string;name:string;brand:string|null;image:string|null;proposed_gross:string;category:string;source:'RPM'|'FMIC';configurable:boolean};
function localProducts(catalog:Awaited<ReturnType<typeof getCatalog>>):HomepageProduct[]{
 return catalog.filter(p=>p.visible!==false&&p.stockStatus!=='unavailable'&&Number.isFinite(p.price)&&p.price>0&&manualCategoryPath(p).length>0).map(p=>({sku:p.sku,name:p.name,brand:p.brand,image:p.images?.[0]??null,proposed_gross:String(p.price),category:manualCategoryPath(p).at(-1)??p.category,source:'RPM',configurable:!!p.configurable}));
}
const supplierSelect="SELECT sku,name,proposed_gross::text AS proposed_gross,NULLIF(trim(data->>'brand'),'') AS brand,("+primaryCategory+")[cardinality("+primaryCategory+")] AS category,(SELECT img.url FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(data->'images')='array' THEN data->'images' ELSE '[]'::jsonb END) WITH ORDINALITY AS img(url,pos) LEFT JOIN rpm_fmic_image_audit a ON a.url=img.url WHERE "+imageUsableSql+" AND trim(img.url)<>'' ORDER BY "+imageOrderSql+" LIMIT 1) AS image FROM rpm_fmic_catalog WHERE "+visibleCatalog+" AND available AND proposed_gross>0";
type SupplierRow=Omit<HomepageProduct,'source'|'configurable'>;
const supplier=(r:SupplierRow):HomepageProduct=>({...r,source:'FMIC',configurable:false});
export async function curatedHomepageProducts(skus:string[]):Promise<HomepageProduct[]>{
 if(!skus.length)return [];
 const catalog=await getCatalog();
 const local=localProducts(catalog);
 // The public PDP resolves visible manual offers first, even when unavailable.
 const occupied=new Set(catalog.filter(p=>p.visible!==false).map(p=>p.sku));
 const remoteSkus=skus.filter(sku=>!occupied.has(sku));
 const rows=isFmicCatalogEnabled()&&remoteSkus.length?(await catalogQuery<SupplierRow>(supplierSelect+" AND sku=ANY($1::text[])",[remoteSkus])).rows.map(supplier):[];
 const bySku=new Map([...rows,...local].map(p=>[p.sku,p]));
 return skus.flatMap(sku=>{const p=bySku.get(sku);return p?[p]:[]});
}
export async function searchHomepageProducts(query:string):Promise<HomepageProduct[]>{
 const q=query.trim().slice(0,120);if(q.length<2)return [];
 const catalog=await getCatalog();
 const local=localProducts(catalog).filter(p=>matchesSearch(q,[p.sku,p.name,p.brand,p.category]));
 const occupied=new Set(catalog.filter(p=>p.visible!==false).map(p=>p.sku));
 const patterns=searchPatterns(q);
 const rows=isFmicCatalogEnabled()&&patterns.length?(await catalogQuery<SupplierRow>(supplierSelect+" AND "+searchConditions(patterns,2)+" ORDER BY CASE WHEN lower(sku)=lower($1) THEN 0 WHEN strpos(lower(name),lower($1))=1 THEN 1 ELSE 2 END,sku LIMIT 20",[q,...patterns])).rows.filter(r=>!occupied.has(r.sku)).map(supplier):[];
 const rank=(p:HomepageProduct)=>p.sku.toLowerCase()===q.toLowerCase()?0:p.name.toLowerCase().startsWith(q.toLowerCase())?1:2;
 return [...local,...rows].sort((a,b)=>rank(a)-rank(b)||a.sku.localeCompare(b.sku)).slice(0,20);
}
