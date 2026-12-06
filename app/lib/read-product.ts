import {cache} from 'react';
import {readFmicProduct} from './fmic-catalog-product';
import type {FmicCatalogDetail} from './fmic-catalog-types';

export const readProduct=cache(async(sku:string):Promise<FmicCatalogDetail|null>=>{
 if(!sku||sku.length>120)return null;
 try{
  return await readFmicProduct(sku,'storefront');
 }catch(error){
  console.error('FMIC product preview failed',error);
  throw new Error('Product catalog temporarily unavailable',{cause:error});
 }
});
