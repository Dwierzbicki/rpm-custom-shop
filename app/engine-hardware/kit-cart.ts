import {CART_EVENT} from '../lib/fmic-cart';
import type {CartLine} from '../data';
import {planKitCart,type KitOffer,type KitProduct} from './kit-offers';
export async function addHardwareKitToCart(ids:string[],expected:KitOffer[]){
 const response=await fetch('/api/catalog',{cache:'no-store'});
 if(!response.ok)throw Error('CATALOG_UNAVAILABLE');
 const data=await response.json();
 if(!Array.isArray(data.products))throw Error('CATALOG_UNAVAILABLE');
 const raw:unknown=JSON.parse(localStorage.getItem('rpm-cart')??'[]');
 if(!Array.isArray(raw))throw Error('INVALID_CART');
 const next=planKitCart(ids,expected,data.products as KitProduct[],raw as CartLine[]);
 localStorage.setItem('rpm-cart',JSON.stringify(next));
 window.dispatchEvent(new Event(CART_EVENT));
}
