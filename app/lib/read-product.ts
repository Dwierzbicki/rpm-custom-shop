import {cache} from 'react';
import {isFmicCatalogEnabled} from './fmic-catalog-access';
import {getCatalog} from './catalog-db';
import {GET} from '../api/admin/fmic-preview/product/route';
import type {Detail} from '../components/storefront/FmicProductPreview';
export const readProduct=cache(async(sku:string):Promise<Detail|null>=>{
 if(!sku||sku.length>120)return null;
 const supplierEnabled=isFmicCatalogEnabled();
 const manual=supplierEnabled?null:(await getCatalog()).filter(p=>p.visible!==false);
 if(manual&&!manual.some(p=>p.sku===sku))return null;
 const response=await GET(new Request('https://rpmcustom.pl/api/catalog/fmic/product?'+new URLSearchParams({sku})));
 if(response.status===404||response.status===400)return null;
 if(!response.ok)throw new Error('Product catalog temporarily unavailable');
 const detail:Detail=await response.json();
 return manual?{...detail,related:detail.related.filter(p=>manual.some(m=>m.sku===p.sku)),variantFamily:null}:detail;
});
