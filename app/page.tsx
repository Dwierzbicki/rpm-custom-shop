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
  if(!state.shopEnabled){
   const visible={...homepage,categories:[],featured:{...homepage.featured,skus:[]},
    sections:homepage.sections.filter(s=>['manifolds','custom','motolab','partners','community'].includes(s.id))};
   return <WorkshopHome homepage={visible} configurator={state.configuratorEnabled}/>;
  }
 }
 return <Storefront homepage={homepage}/>;
}
