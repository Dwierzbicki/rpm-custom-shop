import {manualCategoryPath} from '../category-routing';
import {getCatalog} from './catalog-db';
import {matchesSearch} from './header-search';
import type {Facet} from './fmic-facets';

export async function searchManualCatalog(query:string){
 const catalog=await getCatalog();
 return catalog.flatMap(product=>{
  if(product.visible===false)return [];
  const path=manualCategoryPath(product);
  if(!path.length)return [];
  const {name,sku,brand,engine,category,description,attributes}=product;
  if(query&&!matchesSearch(query,[name,sku,brand,engine,category,description,...path,...Object.values(attributes??{})]))return [];
  return [{product,path}];
 });
}

function millimeters(value?:string){
 const match=value?.trim().match(/^([0-9]+(?:[.,][0-9]+)?)(?:\s*mm)?$/i);
 return match?String(Number(match[1].replace(',','.'))):null;
}

export async function manualListingRows(query:string,stock:string,min:number|null,max:number|null,facets:Facet[]){
 const manual=await searchManualCatalog(query);
 return manual.flatMap(({product,path})=>{
  const available=product.stockStatus==='available';
  if(stock!=='all'&&(stock==='available')!==available)return [];
  if((min!==null&&product.price<min)||(max!==null&&product.price>max))return [];
  const attributes=product.attributes;
  const facetValues:Record<string,string|null>={};
  for(const facet of facets){
   if(facet.key==='producer')continue;
   const raw=(attributes?.[facet.key]??attributes?.[facet.label])?.trim();
   if(!raw)continue;
   if(/\((mm|cm|ml|cc\/min|l\/h|PSI)\)/i.test(facet.label)){
    const match=raw.match(/^([0-9]+(?:[.,][0-9]+)?)(?:\s*[a-zA-Z/]+)?$/);
    facetValues[facet.key]=match?String(Number(match[1].replace(',','.'))):raw;
   }else if(facet.key==='compression'){
    facetValues[facet.key]=raw.replace(/\s*:\s*1$/,'').replace(',','.');
   }else{
    facetValues[facet.key]=raw;
   }
  }
  if(path.includes('Kute korbowody')){
   const profile=attributes?.['Profil']?.trim().toUpperCase();
   facetValues.rod_length=millimeters(attributes?.['Długość między osiami']??attributes?.['Długość korbowodu (mm)']??attributes?.rod_length)??facetValues.rod_length??null;
   facetValues.rod_type=profile&&['H','I','X'].includes(profile)?profile+'-Beam':facetValues.rod_type??null;
  }
  return [{
   sku:product.sku,name:product.name,proposed_gross:product.price,available,
   manual_id:product.id,manual_stock_status:product.stockStatus,target_category:path,
   data:{brand:product.brand,images:product.images??[],facetValues},mapping_status:'manual',
  }];
 });
}
