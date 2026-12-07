import {resolveCategoryPath} from '../category-routing';
import type {View} from './storefront-config';
const viewPaths:Partial<Record<View,string>>={home:'/',catalog:'/sklep',guides:'/power-guides',cart:'/koszyk',garage:'/garage'};
export function storefrontPath(view:View){return viewPaths[view]??null}
export function storefrontLocation(pathname:string,search:string){
 const category=resolveCategoryPath(pathname);
 if(category!==null)return {view:'catalog' as const,query:new URLSearchParams(search).get('q')??'',category};
 const view=(Object.keys(viewPaths) as View[]).find(key=>viewPaths[key]===pathname)??null;
 return {view,query:'',category:null};
}
export function pushStorefrontPath(path:string){
 if(window.location.pathname+window.location.search!==path)window.history.pushState({},'',path);
}

/** Storefront uses History API navigation, so Next metadata alone cannot update the tab. */
export function storefrontTitle(view:View,pathname:string,lang:'pl'|'en',translate:(s:string)=>string=(s)=>s):string|null{
 if(view==='product')return null;
 const titles={home:lang==='en'?'RPM Custom – performance parts and custom fabrication':'RPM Custom – części tuningowe i motorsport',catalog:translate(resolveCategoryPath(pathname)?.at(-1)??'Wszystkie produkty')+' | RPM Custom',cart:(lang==='en'?'Cart':'Koszyk')+' | RPM Custom',checkout:(lang==='en'?'Request':'Zamówienie')+' | RPM Custom',garage:(lang==='en'?'Your garage':'Twój garaż')+' | RPM Custom',guides:'Power Builder | RPM Custom'};
 return titles[view];
}
