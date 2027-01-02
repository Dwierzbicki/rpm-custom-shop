import {getCatalog} from './catalog-db';
import {isRpmManifold,manifoldFamilies,manifoldParam} from './manifold-configurator';
import {automaticWastegate,egtQuantityLimit,flangeType,supportsInternalWastegate} from './product-configuration';

export async function publishedManifolds(){
 const products=await getCatalog('published-manifolds');
 return products.filter(product=>product.visible===true&&product.configurable&&isRpmManifold(product.brand,product.category)
  &&product.optionGroups?.some(group=>group.id==='rpm-flange')&&product.optionGroups.some(group=>group.id==='rpm-wg-diameter'));
}
const flangeImages:Record<string,string>={'t3-single':'t3','t3-twin':'t3t','t4-single':'t4','t4-twin':'t4t','t25-single':'t25','t25-twin':'t25t','vband-single':'vb'};
export function publicManifoldModel(products:Awaited<ReturnType<typeof publishedManifolds>>){
 return products.map(p=>({sku:p.sku,name:p.name,engine:p.engine,family:manifoldFamilies.find(f=>f.sku===p.sku)?.id??null,
  groups:(p.optionGroups??[]).filter(g=>g.id!=='rpm-wastegate').map(g=>({id:g.id,name:g.name,field:manifoldParam(g.id),required:g.required,options:g.options.map(o=>{
   const flange=g.id==='rpm-flange'?flangeType(o.id,o.label):undefined;
   const image=flange?flangeImages[flange]:g.id==='rpm-chassis'?({e36:'E36',e46:'E46',e8x:'E8x',e9x:'E9x'} as Record<string,string>)[o.id]:g.id==='rpm-wg-diameter'?(/^(internal|wg-(35|38|40|44|45|50|54|60))$/.test(o.id)?o.id==='internal'?'wg-internal':o.id:undefined):g.id==='rpm-egt'?o.id==='no'?'egt-none':'egt':g.id==='rpm-thermal-insulation'?o.id==='none'?'ins-none':o.id==='termshield'?'ins-term':undefined:undefined;
   return {id:o.id,label:o.label,price:o.price,image:image?'/manifold-configurator/'+image+'.webp':null,...(flange?{internal:supportsInternalWastegate(flange),wg:automaticWastegate(flange),egtLimit:egtQuantityLimit(flange)}:{})};
  })}))
 }));
}
