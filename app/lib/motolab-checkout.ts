import {normalizeMotoLabCode,simulateMotoLabPrice,type MotoLabCommercial,type MotoLabPeriod} from './motolab-commercial';
export type MotoLabCheckoutInput={period:MotoLabPeriod;code:string};
export type MotoLabQuote={period:MotoLabPeriod;currency:'PLN';revision:number;baseMinor:number;discountMinor:number;totalMinor:number;codeAccepted:boolean;discountPercent:number;calculatedAt:string;preview:true};
export function parseMotoLabCheckout(value:unknown):MotoLabCheckoutInput|null{
 if(!value||typeof value!=='object'||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if((v.period!==30&&v.period!==365)||typeof v.code!=='string'||v.code.length>32)return null;
 const code=v.code.trim()?normalizeMotoLabCode(v.code):'';
 return code===null?null:{period:v.period,code};
}
export function checkoutOffers(settings:MotoLabCommercial){
 return [{period:30 as const,grossMinor:settings.price30},{period:365 as const,grossMinor:settings.price365}];
}
// Estimate only. Never authorize a charge or access grant from this object.
export function calculateMotoLabQuote(settings:MotoLabCommercial,input:MotoLabCheckoutInput,now=new Date()):MotoLabQuote{
 const estimate=simulateMotoLabPrice(settings,input.period,input.code,now);
 return {period:input.period,currency:'PLN',revision:settings.revision,baseMinor:estimate.baseMinor,discountMinor:estimate.baseMinor-estimate.totalMinor,totalMinor:estimate.totalMinor,codeAccepted:estimate.codeAccepted,discountPercent:estimate.discountPercent,calculatedAt:now.toISOString(),preview:true};
}
