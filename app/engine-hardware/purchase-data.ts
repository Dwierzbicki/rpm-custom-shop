import {parts,diagrams} from './catalog';
import {kitSections} from './kit-selection';
export type HardwarePurchase={oem:string;diameter:string;pitch:string;length:string;grade:string;head:string;finish:string;supplier:string;supplierSku:string;costGrosz:number|null;stock:number|null;measured:boolean;note:string};
export const purchaseFields=['diameter','pitch','length','grade','head','finish','supplier','supplierSku','note'] as const;
export function blankPurchase(oem:string):HardwarePurchase{return {oem,diameter:'',pitch:'',length:'',grade:'',head:'',finish:'',supplier:'',supplierSku:'',costGrosz:null,stock:null,measured:false,note:''}}
const known=new Set(parts.map(p=>p.oem));
export function validatePurchase(input:unknown):HardwarePurchase|null{
 if(!input||typeof input!=='object'||Array.isArray(input))return null;
 const x=input as Record<string,unknown>;
 if(typeof x.oem!=='string'||!known.has(x.oem)||typeof x.measured!=='boolean')return null;
 for(const f of purchaseFields){const v=x[f];if(typeof v!=='string'||v.length>(f==='note'?1000:200))return null}
 for(const f of ['costGrosz','stock']){const v=x[f];if(v!==null&&(typeof v!=='number'||!Number.isSafeInteger(v)||v<0||v>100000000))return null}
 if(x.measured&&(!String(x.note).trim()||!String(x.diameter).trim()))return null;
 const result=blankPurchase(x.oem);
 for(const f of purchaseFields)result[f]=String(x[f]).trim();
 return {...result,measured:x.measured,costGrosz:x.costGrosz as number|null,stock:x.stock as number|null};
}
export function purchaseCatalogue(engine?:string){
 return [...new Map(parts.map(p=>[p.oem,p])).values()].map(p=>({...p,uses:diagrams.flatMap(d=>d.usages.filter(u=>u.oem===p.oem).map(u=>({diagram:d.id,position:u.position,quantity:u.quantity,unit:u.quantityUnit??'piece',engine:d.engine,location:u.location.pl})))})).filter(p=>!engine||p.uses.some(u=>u.engine===engine)).sort((a,b)=>a.oem.localeCompare(b.oem));
}
const engineKitBuilders:Record<string,typeof kitSections>={M54B30:kitSections};
export function purchaseKits(engine='M54B30'){const build=Object.prototype.hasOwnProperty.call(engineKitBuilders,engine)?engineKitBuilders[engine]:undefined;if(!build)return [];return build(diagrams.filter(d=>d.engine===engine),parts).map(g=>({id:g.id,title:g.title.pl,rows:g.sections.flatMap(s=>s.rows.map(({usage,part})=>({key:s.diagram!.id+':'+usage.position,oem:usage.oem,name:part?.name.pl??usage.oem,quantity:usage.quantity,unit:usage.quantityUnit??'piece',location:usage.location.pl})))}))}
export function estimateKit(rows:ReturnType<typeof purchaseKits>[number]['rows'],records:HardwarePurchase[],packingGrosz:number,markup:number){
 const byOem=new Map(records.map(r=>[r.oem,r])),counts=new Map<string,number>();
 for(const r of rows)counts.set(r.oem,(counts.get(r.oem)??0)+1);
 let knownGrosz=0,missing=0,overlaps=0;
 for(const r of rows){const p=byOem.get(r.oem);if((counts.get(r.oem)??0)>1){overlaps++;continue}if(p?.costGrosz==null){missing++;continue}knownGrosz+=p.costGrosz*r.quantity}
 // Never present a quote as final: catalogue quantities are not an approved BOM.
 const total=knownGrosz+packingGrosz,net=Math.round(total*(1+markup/100));
 return {knownGrosz,missing,overlaps,net,brutto:Math.round(net*1.23),complete:false as const};
}
