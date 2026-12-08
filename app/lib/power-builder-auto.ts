import type {BuildCandidate,PartsSlot,Fuel} from './motolab-build-plan';
type Quote={sku:string;name:string;unitPrice:number;available:boolean};
type Context={version:string;power:number;tier:string;usage:string;fuel:Fuel;ecu?:string;inletMm:number|null;externalWg:boolean;injectorCc:number|null;pumpLph:number|null;internals?:string;rods?:string;intakeSku?:string;chassis?:string;}
type Option={key:string;candidate:BuildCandidate;quote:Quote};
const number=(name:string,pattern:RegExp)=>{const m=name.match(pattern);return m?Number(m[1].replace(',','.')):null};
const pumpFlow=(o:Option)=>{const explicit=o.candidate.pumpFlowLph;if(explicit!==undefined)return Number.isFinite(explicit)&&explicit>0?explicit:null;const values=[...new Set([...o.candidate.expectedName.matchAll(/\b(\d{2,4})\s*(?:lph|l\s*\/\s*h)\b/gi)].map(m=>Number(m[1])))];return values.length===1&&values[0]>0?values[0]:null};
const injFlow=(o:Option)=>o.candidate.injectorFlowCc??number(o.candidate.expectedName,/\b(\d{3,4})\s*cc\b/i);
const fullInjectors=(o:Option)=>o.candidate.injectorPackSize===6||/zestaw\s*6|\b6\s*szt\b|set of 6|matched set of six/i.test(o.candidate.expectedName)||['tuInjectors','injectors','injectors1500','geInjectors','universal1200','universal1500'].includes(o.key);
/** Known intake applications, not a blanket match for all BMW six-cylinder heads. */
export function intakeApplication(sku:string,version:string):boolean{
 if(sku==='FP-INTK-M50')return ['m50b20','m50b25','m50b30-stroker','m52b20','m52b25','m52b28'].includes(version);
 if(sku==='FP-INTK-2JZGE')return version==='2jz-ge';
 if(['FP-INTK-2JZGTE','FMICPRO-INTAKE-45'].includes(sku))return version==='2jz-gte';
 if(sku==='FMICPRO-INTAKE-32')return version==='m54b30';
 return false;
}
export function intakeIncludesRailAndThrottle(sku:string|undefined){
 return !!sku&&['FP-INTK-M50','FP-INTK-2JZGE','FP-INTK-2JZGTE'].includes(sku);
}
const isExact=(o:Option)=>o.candidate.enginePart?.application==='exact';
const standard=(o:Option)=>o.candidate.enginePart?.sizeLabel==='STD'&&!/\bHX\b|undersize|oversize|nadwymiar|podwymiar|szlif|(?:^|\s|\()[+-]?(?:0?[.,]\d{2,3})(?=\s|$|\)|mm\b)/i.test(o.candidate.expectedName);
/** A selected reference is not an approved fitment. Manual selection cannot bypass measurement review. */
export const measurementReviewSlots=new Set(['pistons','rods','bearings-rod','bearings-main','thrust-bearings','fasteners','gasket','rings','main-fasteners','camshafts','valve-train','intake-valves','exhaust-valves','clutch','flywheel']);
export function requiresMeasurementReview(slot:PartsSlot,selection:Record<string,string>,options:string[]){const chosen=selection[slot.id];return measurementReviewSlots.has(slot.id)&&!!chosen&&chosen!=='own'&&chosen!=='default'&&options.includes(chosen);}
/** Return a preliminary priced recommendation only for reviewed slot-specific criteria.
 * Do not turn generic catalogue alternatives or unmeasured parts into confirmed fitment. */
export function autoRecommendKey(slot:PartsSlot,options:Option[],ctx:Context):string|undefined{
 const live=options.filter(o=>o.quote.available&&o.quote.unitPrice>0&&Number.isFinite(o.quote.unitPrice)&&o.quote.sku===o.candidate.sku&&o.quote.name===o.candidate.expectedName);
 const current=live.find(o=>o.key===slot.candidate);
 const sorted=(items:Option[],rank:(o:Option)=>number=()=>0)=>[...items].sort((a,b)=>rank(a)-rank(b)||a.quote.unitPrice-b.quote.unitPrice||a.candidate.sku.localeCompare(b.candidate.sku))[0]?.key;
 const bySku=(...skus:string[])=>sorted(live.filter(o=>skus.includes(o.candidate.sku)),o=>skus.indexOf(o.candidate.sku));
 switch(slot.id){
  case 'intake-manifold':{
   const knownIntakes=['FP-INTK-M50','FP-INTK-2JZGE','FP-INTK-2JZGTE','FMICPRO-INTAKE-45','FMICPRO-INTAKE-32'];
   const eligible=live.filter(o=>knownIntakes.includes(o.candidate.sku)?intakeApplication(o.candidate.sku,ctx.version):isExact(o)&&o.candidate.enginePart?.kind==='intake-manifold');
   return sorted(eligible,o=>ctx.tier==='premium'&&o.candidate.sku==='FMICPRO-INTAKE-45'?-1:0);
  }
  case 'rail':
   if(intakeIncludesRailAndThrottle(ctx.intakeSku))return undefined;
   return sorted(live.filter(o=>isExact(o)&&o.candidate.enginePart?.kind==='fuel-rail'));
  case 'fasteners':
   // Do not infer M12 machining or thread conversion from an engine-family match.
   return sorted(live.filter(o=>isExact(o)&&o.candidate.enginePart?.kind==='head-fastener'&&!/\bm12\b|\bm12x/i.test(o.candidate.expectedName)));
  case 'bearings-rod':case 'bearings-main':case 'thrust-bearings':
   return sorted(live.filter(o=>isExact(o)&&standard(o)&&(!o.candidate.enginePart?.kind||o.candidate.enginePart.kind===({'bearings-rod':'rod-bearing','bearings-main':'main-bearing','thrust-bearings':'thrust-bearing'}[slot.id]))));
  case 'rods':
   if(ctx.rods==='stock'||ctx.rods==='m50b25nv')return undefined;
   return sorted(live.filter(o=>o.key.startsWith('rpm:')||isExact(o)&&o.candidate.enginePart?.kind==='rod'&&o.candidate.enginePart.lengthMm!==null));
  case 'pistons':
   if(ctx.internals!=='forged')return undefined;
   return sorted(live.filter(o=>o.key.startsWith('rpm:')||o.candidate.piston?.application==='exact'&&/\bSTD\b/i.test(o.candidate.expectedName)));
  case 'gasket':case 'rings':case 'main-fasteners':case 'camshafts':case 'valve-train':case 'intake-valves':case 'exhaust-valves':case 'clutch':case 'flywheel':
   // Engine application alone cannot determine thickness, geometry, RPM or gearbox.
   // Return no arbitrary variant: the quote-only fallback can keep a concrete candidate.
   return undefined;
  case 'intercooler':
   return current?.key;
  case 'regulator':
   return ctx.fuel==='petrol'&&ctx.power<=400?bySku('TS-0404-1022'):undefined;
  case 'breather':
   return bySku('JRSPEC-TANK-003');
  case 'radiator':
   if(ctx.chassis==='e46')return bySku('FMICPRO-RAD-080','MMRAD-E46-323');
   if(ctx.chassis==='e36')return bySku('FMICPRO-RAD-016','MMRAD-E36-92');
   return undefined;
  case 'boost-control':
   return ctx.ecu==='ecu'?bySku('SEN-EBCMAC'):current?.key;
  case 'wideband':
   // EMU Black includes a controller; don't automatically duplicate it.
   return undefined;
  case 'exhaust-wrap':
   return bySku('FP-WRAP-MAG-5');
  case 'wastegate':
   if(!ctx.externalWg)return undefined;
   return ctx.tier==='budget'?bySku('744324500','744324502','TS-0553-1001'):bySku('TS-0553-1001','744324500','744324502');
  case 'bov':
   // A preliminary 50 mm BOV for the common mid-power build; vacuum spring and flange still require review.
   return ctx.power>0&&ctx.power<=650?(bySku('284300001')??sorted(live.filter(o=>/\b50\s*mm\b/i.test(o.candidate.expectedName)&&/pulsar|turbosmart/i.test(o.candidate.expectedName)))):undefined;
  case 'filter':
   return ctx.inletMm===null?undefined:sorted(live.filter(o=>{const d=number(o.candidate.expectedName,/(?:średnica montażowa|średnica przyłącza|inlet diameter|flange (?:id|diameter))\s*[:Øø]?\s*(\d{2,3}(?:[.,]\d+)?)\s*mm/i);return d!==null&&Math.abs(d-ctx.inletMm!)<=.5}));
  case 'injectors':{
   // Flow alone is not evidence of compatibility with ethanol or flex fuel.
   if(ctx.injectorCc===null||ctx.fuel!=='petrol')return undefined;
   const good=live.filter(o=>{const f=injFlow(o);return f!==null&&f>=ctx.injectorCc!&&(fullInjectors(o)||o.candidate.injectorPackSize===1)});
   // Existing engine-specific recommendation first if it satisfies demand.
   if(current&&good.includes(current))return current.key;
   return sorted(good,o=>(fullInjectors(o)?0:10000)+(injFlow(o)??Infinity));
  }
  case 'pump':{
   if(ctx.pumpLph===null||!Number.isFinite(ctx.pumpLph)||ctx.pumpLph<=0)return undefined;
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
export const automaticSlots=new Set(['intake-manifold','rail','fasteners','bearings-rod','bearings-main','thrust-bearings','rods','pistons','gasket','rings','main-fasteners','camshafts','valve-train','intake-valves','exhaust-valves','clutch','flywheel','intercooler','regulator','breather','radiator','boost-control','wideband','exhaust-wrap','wastegate','bov','filter','injectors','pump','oil-cooler','oil-cooler-adapter','iat-sensor','oil-pressure-sensor','oil-temp-sensor','fuel-pressure-sensor']);

/** A concrete engine-specific reference for a quote when dimensions or quantity
 * are missing. Never use a family-only match or choose an arbitrary size variant. */
export function autoQuoteReference(slot:PartsSlot,options:Option[],ctx:Context):string|undefined{
 if(slot.id==='rods'&&(ctx.rods==='stock'||ctx.rods==='m50b25nv')||slot.id==='pistons'&&ctx.internals!=='forged')return undefined;
 const supported=['gasket','rings','main-fasteners','camshafts','valve-train','intake-valves','exhaust-valves','clutch','flywheel','fasteners','bearings-rod','bearings-main','thrust-bearings','rods','pistons'];
 if(!supported.includes(slot.id))return undefined;
 const matching=options.filter(o=>o.quote.available&&o.quote.unitPrice>0&&Number.isFinite(o.quote.unitPrice)&&o.quote.sku===o.candidate.sku&&o.quote.name===o.candidate.expectedName&&(isExact(o)||o.key.startsWith('rpm:')));
 const unique=[...new Map(matching.map(o=>[o.candidate.sku,o])).values()];
 return unique.length===1?unique[0].key:undefined;
}
