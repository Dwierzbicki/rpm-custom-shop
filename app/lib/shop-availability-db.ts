import {getDbPool} from './db';
import {availabilityEnabled,CLOSED_SHOP_AVAILABILITY,DEFAULT_SHOP_AVAILABILITY,validShopAvailability,type ShopAvailability} from './shop-availability';

export async function getShopAvailability():Promise<ShopAvailability>{
 try{
  const result=await getDbPool().query<{data:unknown}>("SELECT data FROM rpm_shop_settings WHERE key='availability'");
  if(!result.rows.length)return {...DEFAULT_SHOP_AVAILABILITY};
  if(!validShopAvailability(result.rows[0].data))throw Error('Invalid shop availability');
  return result.rows[0].data;
 }catch(error){
  if((error as {code?:string})?.code==='42P01')return {...DEFAULT_SHOP_AVAILABILITY};
  throw error;
 }
}
export async function saveShopAvailability(value:ShopAvailability){
 if(!validShopAvailability(value))throw Error('Invalid shop availability');
 // Reuse the existing settings table; initialized by the existing settings modules.
 await getDbPool().query("CREATE TABLE IF NOT EXISTS rpm_shop_settings (key TEXT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())");
 await getDbPool().query("INSERT INTO rpm_shop_settings(key,data,updated_at) VALUES('availability',$1::jsonb,NOW()) ON CONFLICT(key) DO UPDATE SET data=EXCLUDED.data,updated_at=NOW()",[JSON.stringify(value)]);
}
// No cached/open fallback: a failed read closes both public entry points.
export async function publicShopAvailability():Promise<ShopAvailability>{
 try{return await getShopAvailability()}catch{return {...CLOSED_SHOP_AVAILABILITY}}
}
export async function shopSalesAllowed(){return !availabilityEnabled()||(await publicShopAvailability()).shopEnabled}
