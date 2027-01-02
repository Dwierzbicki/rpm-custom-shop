import {publishedManifolds, publicManifoldModel} from './lib/manifold-v2-catalog';
import type {Metadata} from 'next';
import WorkshopHome from './components/storefront/WorkshopHome';
import {availabilityEnabled} from './lib/shop-availability';
import {publicShopAvailability} from './lib/shop-availability-db';
import Storefront from './Storefront';
import {getPublicHomepageSettings} from './lib/homepage-settings-db';
import {seoRobots} from './lib/seo-policy';
export const dynamic='force-dynamic';
export function generateMetadata():Metadata{return {alternates:{canonical:'/'},robots:seoRobots(true)}}
export default async function Page(){
 const homepage=await getPublicHomepageSettings();
 if(availabilityEnabled()){
  const state=await publicShopAvailability();
  const engines=state.configuratorEnabled && homepage.sections.some(s=>s.id==='manifolds'&&s.enabled)
   ? await publishedManifolds().then(publicManifoldModel).then(items=>items.flatMap(item=>{
      const options=item.groups.find(g=>g.id==='rpm-engine')?.options;
      const link='/konfigurator?produkt='+encodeURIComponent(item.sku);
      const brand=item.family==='bmw'?'BMW':item.family==='2jz-ge'?'Toyota':'RPM Custom';
      return options?.length
       ? options.map(o=>({brand,label:o.label,href:link+'&silnik='+encodeURIComponent(o.id)}))
       : [{brand,label:item.family==='2jz-ge'?'2JZ-GE':item.engine||item.name,href:link}];
     })).catch(error=>{console.error('Homepage engine selection unavailable',error?.name);return []})
   : undefined;
  if(!state.shopEnabled){
   const visible={...homepage,categories:[],featured:{...homepage.featured,skus:[]},
    sections:homepage.sections.filter(s=>['manifolds','custom','motolab','partners','community'].includes(s.id))};
   return <WorkshopHome engines={engines} homepage={visible} configurator={state.configuratorEnabled}/>;
  }
  return <Storefront homepage={homepage} engines={engines} configurator={state.configuratorEnabled}/>;
 }
 return <Storefront homepage={homepage}/>;
}
