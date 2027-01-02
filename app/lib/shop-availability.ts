/** Rollout is explicitly opted in; the existing password-protected pilot remains the fallback. */
export type ShopAvailability={shopEnabled:boolean;configuratorEnabled:boolean};
export const DEFAULT_SHOP_AVAILABILITY:ShopAvailability={shopEnabled:false,configuratorEnabled:true};
export const CLOSED_SHOP_AVAILABILITY:ShopAvailability={shopEnabled:false,configuratorEnabled:false};
export function availabilityEnabled(env:Record<string,string|undefined>=process.env){return env.SHOP_AVAILABILITY_ENABLED==='1'}
export function validShopAvailability(value:unknown):value is ShopAvailability{
 if(typeof value!=='object'||value===null||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return Object.keys(v).length===2&&typeof v.shopEnabled==='boolean'&&typeof v.configuratorEnabled==='boolean';
}
export function isConfiguratorPath(path:string){return path==='/konfigurator'||path==='/konfigurator-kolektora'}
const prefixes=['/sklep','/produkt','/koszyk','/checkout','/account','/garage','/login','/register','/forgot-password','/reset-password','/informacje','/api/catalog','/api/orders','/api/account','/api/auth','/api/settings','/api/company','/api/community','/api/homepage'];
export function isStorefrontPath(path:string){return path==='/'||prefixes.some(p=>path===p||path.startsWith(p+'/'))}
// Only assets that exist in the publicly shipped storefront. Never exempt arbitrary APIs or Next data.
export function isStorefrontAsset(path:string,method:string){
 return (method==='GET'||method==='HEAD')&&(/^\/(?:_next\/static|optimized|category-icons|category-photos|brands|cars)\//.test(path)||['/rpm-hero-drift.png','/rpm-logo.png.png','/motolab/engine-bay-motorsport.webp'].includes(path));
}
