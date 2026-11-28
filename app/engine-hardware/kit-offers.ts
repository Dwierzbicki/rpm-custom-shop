import type {CartLine,Product} from '../data';
import {isRetiredDemoProductId} from '../data';
import {configuredCartLine} from '../lib/product-configuration';
import {kitCategoryIds,parseKitCategories} from './kit-selection';
export const KIT_CATEGORY_ATTRIBUTE='Engine Hardware M54B30';
export const KIT_APPROVED_ATTRIBUTE='Engine Hardware – zatwierdzony komplet';
export type KitProduct=Product&{visible?:boolean;stockStatus?:'available'|'order'|'unavailable'};
export type KitOffer={categoryId:string;id:number;sku:string;price:number};
export function resolveKitOffers(products:KitProduct[]):KitOffer[]{
 return kitCategoryIds.flatMap(categoryId=>{
  const candidates=products.filter(p=>p.attributes?.[KIT_CATEGORY_ATTRIBUTE]===categoryId&&p.attributes?.[KIT_APPROVED_ATTRIBUTE]==='TAK'&&p.brand.trim().toLowerCase()==='rpm custom'&&/^(?:BMW\s+)?M54B30$/i.test(p.engine.trim())&&p.visible===true&&!p.configurable&&!(p.optionGroups??[]).length&&(p.stockStatus==='available'||p.stockStatus==='order')&&Number.isSafeInteger(p.id)&&p.id>0&&!isRetiredDemoProductId(p.id)&&typeof p.sku==='string'&&!!p.sku&&Number.isFinite(p.price)&&p.price>0);
  if(candidates.length!==1)return [];
  const p=candidates[0];return [{categoryId,id:p.id,sku:p.sku,price:p.price}];
 });
}
/** Revalidate the whole selection before constructing any cart update. One product per category. */
export function planKitCart(ids:string[],expected:KitOffer[],products:KitProduct[],existing:CartLine[]):CartLine[]{
 const selected=parseKitCategories(ids.join(','));
 if(!selected)throw Error('INVALID_SELECTION');
 const offers=resolveKitOffers(products);
 const additions=selected.map(id=>{
  const before=expected.find(o=>o.categoryId===id),now=offers.find(o=>o.categoryId===id);
  if(!before||!now||before.id!==now.id||before.sku!==now.sku||before.price!==now.price)throw Error('OFFER_CHANGED');
  const p=products.find(p=>p.id===now.id&&p.sku===now.sku);
  if(!p)throw Error('OFFER_CHANGED');
  const line=configuredCartLine(p,{qty:1,chosenOptions:{},engine:'',flange:'',wg:'',egt:false});
  if(!line||line.unitPrice!==now.price)throw Error('OFFER_CHANGED');
  return line;
 });
 if(new Set(additions.map(l=>l.productId)).size!==additions.length)throw Error('DUPLICATE_OFFER');
 let next=existing.filter(l=>l&&(l.fmicSku||!isRetiredDemoProductId(l.productId)));
 for(const line of additions){
  const current=next.find(l=>l.key===line.key);
  if(current&&(!Number.isSafeInteger(current.qty)||current.qty<1||current.qty>=50))throw Error('CART_LIMIT');
  if(!current&&next.length>=30)throw Error('CART_LIMIT');
  next=current?next.map(l=>l.key===line.key?{...line,qty:l.qty+1}:l):[...next,line];
 }
 return next;
}
