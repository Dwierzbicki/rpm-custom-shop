import {productPath,productRouteSku} from './product-path';
import {categoryPath,resolveCategoryPath} from '../category-routing';
import {productImageUrls,socialOrigin} from './social-metadata';
export const origin=socialOrigin;
export type SeoProduct={mpn?:string;name:string;sku:string;brand?:string;description?:string;images?:string[];visible?:boolean;price?:number;proposed_gross?:string;available?:boolean;manual_stock_status?:string;stockStatus?:string;manual_id?:number;id?:number;target_category?:string[]};
export const plainText=(s:string|undefined)=>(s??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
export function realImages(images:string[]|undefined){return productImageUrls(images).slice(0,8)}
export function ownProductEligible(p:SeoProduct){
 const price=Number(p.price??p.proposed_gross),description=plainText(p.description);
 return !!(p.id||p.manual_id)&&p.visible!==false&&p.available!==false&&p.stockStatus!=='unavailable'&&p.manual_stock_status!=='unavailable'&&typeof p.sku==='string'&&p.sku.trim().length>0&&productRouteSku(undefined,p.sku)===p.sku&&!!plainText(p.name)&&description.length>=40&&description!==plainText(p.name)&&realImages(p.images).length>0&&Number.isFinite(price)&&price>0;
}
export function initialSitemap(products:SeoProduct[]){
 const identities=new Map<string,Set<string>>();
 for(const p of products){
  if(p.visible===false||typeof p.sku!=='string'||typeof p.name!=='string')continue;
  const urls=identities.get(p.sku)??new Set<string>();urls.add(productPath(p.name,p.sku));identities.set(p.sku,urls);
 }
 // Conflicting product identities must be repaired in the catalogue before indexing.
 return [...new Set(['/','/konfigurator-kolektora',...products.filter(p=>ownProductEligible(p)&&identities.get(p.sku)?.size===1).map(p=>productPath(p.name,p.sku))])].map(path=>({url:new URL(path,origin).href}));
}
export function categoryMetadata(path:string[]){
 const title=path.length?path.at(-1)!:'Części tuningowe i motorsport';
 return {title,description:(path.length?path.join(' – '):'Katalog części tuningowych')+' – RPM Custom. Sprawdź produkty i dobierz części do swojego projektu.',alternates:{canonical:path.length?categoryPath(path):'/sklep'},robots:{index:false,follow:false}};
}
/** Quote-only model: identify the product without advertising a binding offer or fabricated ratings. */
export function productJsonLd(p:SeoProduct,quoteOnly=false){
 if(quoteOnly){
  if(p.manual_id||p.id||p.visible===false||!p.available||!plainText(p.name)||!p.sku.trim()||
   !realImages(p.images).length||plainText(p.description).length<40)return null;
 }else if(!ownProductEligible(p))return null;
 const url=new URL(productPath(p.name,p.sku),origin).href;
 const product={'@type':'Product','@id':url+'#product',url,name:plainText(p.name),sku:p.sku,...(p.mpn&&p.mpn!==p.sku?{mpn:p.mpn}:{}),description:plainText(p.description),image:realImages(p.images),...(plainText(p.brand)?{brand:{'@type':'Brand',name:plainText(p.brand)}}:{})};
 const category=p.target_category??[];
 const valid=category.length&&resolveCategoryPath(categoryPath(category))?.join('\n')===category.join('\n');
 const trail=[{name:'RPM Custom',item:origin+'/'},...(valid?[{name:'Sklep',item:origin+'/sklep'},...category.map((name,i)=>({name,item:origin+categoryPath(category.slice(0,i+1))}))]:[]),{name:plainText(p.name),item:url}];
 return {'@context':'https://schema.org','@graph':[product,{'@type':'BreadcrumbList',itemListElement:trail.map((v,i)=>({'@type':'ListItem',position:i+1,...v}))}]};
}
export function safeJsonLd(value:unknown){return JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')}

export function supplierMetadataInput<T extends SeoProduct & {technical?:{intro?:string}}>(p:T){
 if(p.manual_id||p.id)return p;
 const title=plainText(p.name);
 const suffix=title.toLowerCase().includes(p.sku.toLowerCase())&&title.length<=95?'':' · '+p.sku;
 const limit=Math.max(28,95-suffix.length);
 const short=title.length>limit?title.slice(0,limit-1).replace(/\s+\S*$/,'')+'…':title;
 const intro=[p.technical?.intro,p.description].map(plainText).map(value=>{
  const clean=value.replace(/\s+Kod produktu:\s*.*$/i,'');
  return clean.startsWith(title+'. ')?clean.slice(title.length+2):clean;
 }).find(v=>v.length>20&&v!==title&&v!==title+'.');
 return {...p,name:short+suffix,technical:undefined,description:(intro&&/^271148[AB]_(?:1[3-9]|2\d)mm$/.test(p.sku)&&!intro.includes(p.sku)?p.sku+' · '+intro:intro)||[title,p.sku,'Sprawdź dane części i poproś o wycenę.'].join(' · ')};
}
