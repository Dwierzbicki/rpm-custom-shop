import {MOTOLAB_ACCESS_OFFERS} from './motolab-membership';
export const MAX_MOTOLAB_CODES=50;
export type MotoLabPeriod=30|365;
export type MotoLabDiscount={code:string;percent:number;scope:'all'|MotoLabPeriod;enabled:boolean;validThrough:string|null};
export type MotoLabCommercial={revision:number;price30:number;price365:number;codes:MotoLabDiscount[]};
export const DEFAULT_MOTOLAB_COMMERCIAL:MotoLabCommercial={revision:0,price30:MOTOLAB_ACCESS_OFFERS[0].grossMinor,price365:MOTOLAB_ACCESS_OFFERS[1].grossMinor,codes:[]};
export function normalizeMotoLabCode(value:unknown):string|null{
 if(typeof value!=='string')return null;
 const code=value.trim().toUpperCase();
 return /^[A-Z0-9][A-Z0-9_-]{2,31}$/.test(code)&&code===code.trim()?code:null;
}
export function parseMotoLabPrice(value:string):number|null{
 const normalized=value.trim().replace(',','.');
 if(!/^\d{1,5}(?:\.\d{1,2})?$/.test(normalized))return null;
 const [whole,fraction='']=normalized.split('.');
 const minor=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return minor>=100&&minor<=1000000?minor:null;
}
const isObject=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const price=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=100&&v<=1000000;
function validDate(v:unknown):v is string{
 return typeof v==='string'&&/^20\d{2}-\d{2}-\d{2}$/.test(v)&&v.length===10&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
}
export function parseMotoLabCommercial(value:unknown):MotoLabCommercial|null{
 if(!isObject(value)||typeof value.revision!=='number'||!Number.isSafeInteger(value.revision)||value.revision<0||value.revision>=Number.MAX_SAFE_INTEGER||!price(value.price30)||!price(value.price365)||!Array.isArray(value.codes)||value.codes.length>MAX_MOTOLAB_CODES)return null;
 const codes:MotoLabDiscount[]=[],seen=new Set<string>();
 for(const c of value.codes){
  if(!isObject(c))return null;
  const code=normalizeMotoLabCode(c.code);
  if(!code||seen.has(code)||typeof c.percent!=='number'||!Number.isInteger(c.percent)||c.percent<1||c.percent>90||(c.scope!=='all'&&c.scope!==30&&c.scope!==365)||typeof c.enabled!=='boolean'||(c.validThrough!==null&&!validDate(c.validThrough)))return null;
  seen.add(code);codes.push({code,percent:c.percent,scope:c.scope,enabled:c.enabled,validThrough:c.validThrough});
 }
 return {revision:value.revision,price30:value.price30,price365:value.price365,codes};
}
// Admin-only estimate. No reservation, redemption, invoice, payment or entitlement creation.
export function simulateMotoLabPrice(settings:MotoLabCommercial,period:MotoLabPeriod,rawCode:string,now=new Date()){
 const baseMinor=period===30?settings.price30:settings.price365;
 const code=normalizeMotoLabCode(rawCode);
 if(!rawCode.trim())return {baseMinor,totalMinor:baseMinor,discountPercent:0,codeAccepted:false};
 const match=settings.codes.find(c=>c.code===code&&c.enabled&&(c.scope==='all'||c.scope===period)&&(!c.validThrough||now.toISOString().slice(0,10)<=c.validThrough));
 return {baseMinor,totalMinor:match?Math.round(baseMinor*(100-match.percent)/100):baseMinor,discountPercent:match?.percent??0,codeAccepted:!!match};
}
