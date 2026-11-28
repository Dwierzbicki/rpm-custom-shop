import type {BuildCandidate,PartsSlot,Fuel} from './motolab-build-plan';
type Quote={sku:string;name:string;unitPrice:number;available:boolean};
type Context={version:string;power:number;tier:string;usage:string;fuel:Fuel;ecu?:string;inletMm:number|null;externalWg:boolean;injectorCc:number|null;pumpLph:number|null};
type Option={key:string;candidate:BuildCandidate;quote:Quote};
const number=(name:string,pattern:RegExp)=>{const m=name.match(pattern);return m?Number(m[1].replace(',','.')):null};
const pumpFlow=(o:Option)=>o.candidate.pumpFlowLph??number(o.candidate.expectedName,/\b(\d{2,4})\s*(?:lph|l\s*\/\s*h)\b/i);
const injFlow=(o:Option)=>o.candidate.injectorFlowCc??number(o.candidate.expectedName,/\b(\d{3,4})\s*cc\b/i);
const fullInjectors=(o:Option)=>o.candidate.injectorPackSize===6||/zestaw\s*6|\b6\s*szt\b|set of 6|matched set of six/i.test(o.candidate.expectedName)||['tuInjectors','injectors','injectors1500','geInjectors','universal1200','universal1500'].includes(o.key);
/** Return a preliminary priced recommendation only for reviewed slot-specific criteria.
 * Do not turn generic catalogue alternatives or unmeasured parts into confirmed fitment. */
export function autoRecommendKey(slot:PartsSlot,options:Option[],ctx:Context):string|undefined{
 const live=options.filter(o=>o.quote.available&&o.quote.unitPrice>0&&Number.isFinite(o.quote.unitPrice)&&o.quote.sku===o.candidate.sku&&o.quote.name===o.candidate.expectedName);
 const current=live.find(o=>o.key===slot.candidate);
 const sorted=(items:Option[],rank:(o:Option)=>number=()=>0)=>[...items].sort((a,b)=>rank(a)-rank(b)||a.quote.unitPrice-b.quote.unitPrice||a.candidate.sku.localeCompare(b.candidate.sku))[0]?.key;
 const bySku=(...skus:string[])=>sorted(live.filter(o=>skus.includes(o.candidate.sku)),o=>skus.indexOf(o.candidate.sku));
 switch(slot.id){
  case 'wastegate':
   if(!ctx.externalWg)return undefined;
   return ctx.tier==='budget'?bySku('744324500','744324502','TS-0553-1001'):bySku('TS-0553-1001','744324500','744324502');
  case 'bov':
   // A preliminary 50 mm BOV for the common mid-power build; vacuum spring and flange still require review.
   return ctx.power>0&&ctx.power<=650?(bySku('284300001')??sorted(live.filter(o=>/\b50\s*mm\b/i.test(o.candidate.expectedName)&&/pulsar|turbosmart/i.test(o.candidate.expectedName)))):undefined;
  case 'filter':
   return ctx.inletMm===null?undefined:sorted(live.filter(o=>{const d=number(o.candidate.expectedName,/(?:średnica montażowa|średnica przyłącza|inlet diameter|flange (?:id|diameter))\s*[:Øø]?\s*(\d{2,3}(?:[.,]\d+)?)\s*mm/i);return d!==null&&Math.abs(d-ctx.inletMm!)<=.5}));
  case 'injectors':{
   if(ctx.injectorCc===null)return undefined;
   const good=live.filter(o=>{const f=injFlow(o);return f!==null&&f>=ctx.injectorCc!&&(fullInjectors(o)||o.candidate.injectorPackSize===1)});
   // Existing engine-specific recommendation first if it satisfies demand.
   if(current&&good.includes(current))return current.key;
   // For ethanol, do not infer fuel compatibility from nominal flow.
   if(ctx.fuel!=='petrol')return undefined;
   return sorted(good,o=>(fullInjectors(o)?0:10000)+(injFlow(o)??Infinity));
  }
  case 'pump':{
   if(ctx.pumpLph===null)return undefined;
   const good=live.filter(o=>{const f=pumpFlow(o);return f!==null&&f>=ctx.pumpLph!&&(ctx.fuel==='petrol'||/\bE85\b/i.test(o.candidate.expectedName))});
   return current&&good.includes(current)?current.key:sorted(good.filter(o=>/deatschwerks|walbro|\baem\b/i.test(o.candidate.expectedName)),o=>pumpFlow(o)??Infinity);
  }
  case 'oil-cooler':{
   const rows=ctx.usage==='street'?13:ctx.tier==='premium'?25:19;
   return sorted(live.filter(o=>new RegExp('\\b'+rows+'\\s*[- ]?rzęd|\\b'+rows+'\\s*row','i').test(o.candidate.expectedName)),o=>o.key==='oilcool_OIL_'+rows+'_FMICPRO_B'?0:1);
  }
  case 'oil-cooler-adapter':
   return /^m5[24]/.test(ctx.version)?bySku('FP-SW-017'):undefined;
  case 'iat-sensor':return ctx.ecu==='ecu'?bySku('SEN-IAT'):undefined;
  case 'oil-pressure-sensor':return ctx.ecu==='ecu'?bySku('ECU-1T1CZU0003'):undefined;
  case 'oil-temp-sensor':return ctx.ecu==='ecu'?bySku('SEN-ECU-OILTEMP'):undefined;
  case 'fuel-pressure-sensor':return ctx.ecu==='ecu'?bySku('SEN-ECU-FUEL7B'):undefined;
  default:return undefined;
 }
}
export const automaticSlots=new Set(['wastegate','bov','filter','injectors','pump','oil-cooler','oil-cooler-adapter','iat-sensor','oil-pressure-sensor','oil-temp-sensor','fuel-pressure-sensor']);
