import type {Metadata} from 'next';
import {notFound,redirect} from 'next/navigation';
import {readProduct} from '../../../lib/read-product';
import {productPath,productRouteSku,isCanonicalProductRoute,productRedirectPath} from '../../../lib/product-path';
import {productSocialMetadata} from '../../../lib/social-metadata';
import {ownProductEligible,productJsonLd,safeJsonLd,supplierMetadataInput} from '../../../lib/seo-content';
import {seoEnabled,seoRobots,productParamsIndexable} from '../../../lib/seo-policy';
import {isRpmManifold,manifoldParam,manifoldSelection} from '../../../lib/manifold-configurator';
import ProductPageClient from '../../ProductPageClient';
export const dynamic='force-dynamic';
type Props={params:Promise<{slug:string;sku?:string[]}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({params,searchParams}:Props):Promise<Metadata>{
 const [{slug,sku:parts},query]=await Promise.all([params,searchParams]);
 const sku=productRouteSku(parts,query.sku);
 const data=sku?await readProduct(sku):null;
 if(!data)return {title:'Nie znaleziono produktu',robots:{index:false,follow:false}};
 const p=data.product;
 return {...productSocialMetadata(supplierMetadataInput(p),productPath(p.name,p.sku)),robots:seoRobots(isCanonicalProductRoute(p.name,p.sku,slug,parts)&&ownProductEligible(p)&&productParamsIndexable(query,!parts?.length))};
}
export default async function Page({params,searchParams}:Props){
 const [{slug,sku:parts},query]=await Promise.all([params,searchParams]);
 const sku=productRouteSku(parts,query.sku);
 if(!sku)notFound();
 const data=await readProduct(sku);
 if(!data)notFound();
 const p=data.product;
 if(!isCanonicalProductRoute(p.name,p.sku,slug,parts))redirect(productRedirectPath(p.name,p.sku,query));
 const handoff=new URLSearchParams();
 if(p.manual_id&&isRpmManifold(p.brand,p.target_category.at(-1)??'')){
  for(const group of p.optionGroups??[]){
   const field=manifoldParam(group.id);
   const value=query[field];
   if(typeof value==='string')handoff.set(field,value);
  }
 }
 const initialOptions=manifoldSelection(p.optionGroups??[],handoff).options;
 const schema=seoEnabled()&&productParamsIndexable(query,!parts?.length)?productJsonLd(p,!p.manual_id):null;
 return <>{schema&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJsonLd(schema)}}/>}<ProductPageClient data={data} initialOptions={initialOptions}/></>;
}
