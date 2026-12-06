import {NextResponse} from 'next/server';
import {isFmicCatalogEnabled} from './fmic-catalog-access';
import {readFmicListing} from './fmic-catalog-listing';
import {readFmicSuggestions} from './fmic-catalog-suggestions';
import {readFmicProduct} from './fmic-catalog-product';
import type {FmicCatalogAudience} from './fmic-catalog-types';

const privateHeaders={'Cache-Control':'private, no-store'};

function catalogUnavailable(audience:FmicCatalogAudience){
 if(audience==='storefront'&&!isFmicCatalogEnabled()){
  return NextResponse.json({error:'Katalog jeszcze niedostępny'},{status:503,headers:privateHeaders});
 }
}

export async function listingResponse(params:URLSearchParams,audience:FmicCatalogAudience){
 const unavailable=catalogUnavailable(audience);
 if(unavailable)return unavailable;
 try{
  const result=await readFmicListing(params,audience);
  if(!result)return NextResponse.json({error:'Wybierz kategorię sklepu'},{status:400});
  return NextResponse.json(result,'categories' in result?{headers:privateHeaders}:undefined);
 }catch(error){
  console.error('FMIC preview failed',error);
  return NextResponse.json({error:'Nie udało się pobrać podglądu'},{status:500});
 }
}

export async function suggestionsResponse(params:URLSearchParams,audience:FmicCatalogAudience){
 const unavailable=catalogUnavailable(audience);
 if(unavailable)return unavailable;
 try{
  return NextResponse.json(await readFmicSuggestions(params,audience),{headers:privateHeaders});
 }catch(error){
  console.error('FMIC suggestions failed',error);
  return NextResponse.json({error:'Nie udało się pobrać podpowiedzi'},{status:500,headers:privateHeaders});
 }
}

export async function productResponse(params:URLSearchParams,audience:FmicCatalogAudience){
 const unavailable=catalogUnavailable(audience);
 if(unavailable)return unavailable;
 const sku=params.get('sku')??'';
 if(!sku||sku.length>120)return NextResponse.json({error:'Nieprawidłowy SKU'},{status:400,headers:privateHeaders});
 try{
  const result=await readFmicProduct(sku,audience);
  if(!result)return NextResponse.json({error:'Nie znaleziono produktu'},{status:404,headers:privateHeaders});
  return NextResponse.json(result,{headers:privateHeaders});
 }catch(error){
  console.error('FMIC product preview failed',error);
  return NextResponse.json({error:'Nie udało się pobrać produktu'},{status:500,headers:privateHeaders});
 }
}
