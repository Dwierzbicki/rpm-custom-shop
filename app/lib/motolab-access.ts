import {nativeCustomer} from './native-customer-db';
import type {MotoLabToolId} from './motolab-tools';

export type MotoLabAccess = {allowed:true; customerId:string; plan:'beta'} | {allowed:false; reason:'authentication-required'|'unavailable'};

// Beta policy is intentionally separate from session validation.
// Future entitlement checks must use server-side subscription records.
export async function resolveMotoLabAccess(token:string|undefined, tool:MotoLabToolId):Promise<MotoLabAccess>{
 if(process.env.CUSTOMER_ACCOUNTS_ENABLED!=='1')return {allowed:false,reason:'unavailable'};
 try{
  const customer=await nativeCustomer(token);
  if(!customer)return {allowed:false,reason:'authentication-required'};
  return betaEntitlement(customer.id,tool);
 }catch{return {allowed:false,reason:'unavailable'}}
}

function betaEntitlement(customerId:string, _tool:MotoLabToolId):MotoLabAccess{
 return {allowed:true,customerId,plan:'beta'};
}
