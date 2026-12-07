import {productPath} from './product-path';
import {categoryPath,resolveCategoryPath} from '../category-routing';
export const origin='https://rpmcustom.pl';
export type SeoProduct={name:string;sku:string;brand?:string;description?:string;images?:string[];visible?:boolean;price?:number;proposed_gross?:string;available?:boolean;manual_stock_status?:string;stockStatus?:string;manual_id?:number;id?:number;target_category?:string[]};
export const plainText=(s:string|undefined)=>(s??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/\s+/g,' ').trim();
export function realImages(images:string[]|undefined){return [...new Set((images??[]).flatMap(s=>{try{if(typeof s!=='string'||!s.trim())return [];const u=new URL(s,origin);return u.pathname!=='/'&&u.protocol==='https:'&&!u.username&&!u.password&&!/placeholder|social-card|rpm-logo/i.test(u.pathname)?[u.href]:[]}catch{return []}}))].slice(0,8)}
export function ownProductEligible(p:SeoProduct){
 const price=Number(p.price??p.proposed_gross),description=plainText(p.description);
 return !!(p.id||p.manual_id)&&p.visible!==false&&p.available!==false&&p.stockStatus!=='unavailable'&&p.manual_stock_status!=='unavailable'&&!!p.sku&&!!plainText(p.name)&&description.length>=40&&description!==plainText(p.name)&&realImages(p.images).length>0&&Number.isFinite(price)&&price>0;
}
export function initialSitemap(products:SeoProduct[]){
 return [...new Set(['/','/konfigurator-kolektora',...products.filter(ownProductEligible).map(p=>productPath(p.name,p.sku))])].map(path=>({url:new URL(path,origin).href}));
}
export function categoryMetadata(path:string[]){
 const title=path.length?path.at(-1)!:'Części tuningowe i motorsport';
 return {title,description:(path.length?path.join(' – '):'Katalog części tuningowych')+' – RPM Custom. Sprawdź produkty i dobierz części do swojego projektu.',alternates:{canonical:path.length?categoryPath(path):'/sklep'},robots:{index:false,follow:false}};
}
/** Quote-only model: identify the product without advertising a binding offer or fabricated ratings. */
export function productJsonLd(p:SeoProduct){
 if(!ownProductEligible(p))return null;
 const url=new URL(productPath(p.name,p.sku),origin).href;
 const product={'@type':'Product','@id':url+'#product',url,name:plainText(p.name),sku:p.sku,description:plainText(p.description),image:realImages(p.images),...(plainText(p.brand)?{brand:{'@type':'Brand',name:plainText(p.brand)}}:{})};
 const category=p.target_category??[];
 const valid=category.length&&resolveCategoryPath(categoryPath(category))?.join('\n')===category.join('\n');
 const trail=[{name:'RPM Custom',item:origin+'/'},...(valid?[{name:'Sklep',item:origin+'/sklep'},...category.map((name,i)=>({name,item:origin+categoryPath(category.slice(0,i+1))}))]:[]),{name:plainText(p.name),item:url}];
 return {'@context':'https://schema.org','@graph':[product,{'@type':'BreadcrumbList',itemListElement:trail.map((v,i)=>({'@type':'ListItem',position:i+1,...v}))}]};
}
export function safeJsonLd(value:unknown){return JSON.stringify(value).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')}
