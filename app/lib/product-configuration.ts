import type {Product,CartLine,ProductOptionGroup} from '../data';
/** Keep count identical on PDP, legacy configurator, Power Builder and order validation. */
export function supportsInternalWastegate(flangeId:string|undefined):boolean{return /^(?:t3|t25|vband)(?:-|$)/i.test(flangeId??'')}
export function automaticWastegate(flangeId:string|undefined,wgChoice?:string):string{
 if(!flangeId)return '';
 if(wgChoice==='internal'&&supportsInternalWastegate(flangeId))return '0× WG';
 return /^t4(?:-|$)/i.test(flangeId)||flangeId.endsWith('-twin')?'2× WG':'1× WG';
}
/** Catalog IDs are stable keys, not physical flange types: operators may rename or add options. */
export function flangeType(id:string|undefined,label?:string):string|undefined{
 if(!label?.trim())return id;
 const normalized=label.trim().toLowerCase();
 const twin=/\btwin[\s_-]*scroll\b|\bts\b/.test(normalized)&&!/(?:bez|non)[\s_-]+ts\b/.test(normalized);
 const family=normalized.match(/\bt\s*(25|3|4)\b/)?.[1];
 const base=family?'t'+family:/\bv[\s_-]*band\b/.test(normalized)?'vband':'custom';
 return base+(twin?'-twin':'-single');
}
export function catalogFlangeType(groups:ProductOptionGroup[],id:string|undefined){
 return flangeType(id,groups.find(g=>g.id==='rpm-flange')?.options.find(o=>o.id===id)?.label);
}
export const egtMountingNoteLabel='Miejsce montażu EGT';
export function egtQuantityLimit(flangeId:string|undefined){return /(?:^|[-_])(?:twin|ts)$/i.test(flangeId??'')?8:7}
export function normalizeEgtMountingNote(value:unknown):string|null{
 if(value===undefined||value===null||value==='')return '';
 if(typeof value!=='string'||value.length>500||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))return null;
 return value.trim();
}
export function allowedConfigurationGroups(groups:ProductOptionGroup[],flangeId:string|undefined):ProductOptionGroup[]{
 const physicalFlange=catalogFlangeType(groups,flangeId);
 return groups.map(g=>g.id==='rpm-wg-diameter'?{...g,options:g.options.filter(o=>o.id!=='internal'||supportsInternalWastegate(physicalFlange))}:g.id==='rpm-egt'?{...g,options:g.options.filter(o=>!o.id.startsWith('egt-count-')||Number(o.id.slice(10))<=egtQuantityLimit(physicalFlange))}:g);
}
export type Configuration={chosenOptions:Record<string,string>;engine:string;flange:string;wg:string;egt:boolean;qty:number;egtMountingNote?:string};
export function describeConfiguration(selected:Product,{chosenOptions,engine,flange,wg,qty}:Configuration){
 const rpmFlange=chosenOptions['rpm-flange'];
 const customGroups=allowedConfigurationGroups((selected.optionGroups??[]).filter(g=>!(selected.optionGroups??[]).some(f=>f.id==='rpm-flange')||g.id!=='rpm-wastegate'),rpmFlange);
 const automaticWg=automaticWastegate(catalogFlangeType(selected.optionGroups??[],rpmFlange),chosenOptions['rpm-wg-diameter']);
 const usesCustom=customGroups.length>0;
 const customReady=customGroups.every(g=>chosenOptions[g.id]?g.options.some(o=>o.id===chosenOptions[g.id]):!g.required);
 const customExtra=customGroups.reduce((sum,g)=>sum+(g.options.find(o=>o.id===chosenOptions[g.id])?.price??0),0);
 const selectedPrice=Math.round((selected.price+customExtra)*100)/100;
 const unitPrice=usesCustom?selectedPrice:selected.price;
 const totalPrice=Math.round(unitPrice*qty*100)/100;
 const canAdd=usesCustom?customReady:!selected.configurable||((selected.id!==1||!!engine)&&!!flange&&!!wg);

 return {customGroups,automaticWg,usesCustom,customExtra,selectedPrice,unitPrice,totalPrice,canAdd};
}
export function configuredCartLine(selected:Product,configuration:Configuration):CartLine|null{
 const {chosenOptions,engine,flange,wg,egt,qty}=configuration;
 const {customGroups,automaticWg,usesCustom,selectedPrice,canAdd}=describeConfiguration(selected,configuration);
 const note=normalizeEgtMountingNote(configuration.egtMountingNote);
 if(!canAdd||note===null||note&&!chosenOptions['rpm-egt']?.startsWith('egt-count-'))return null;
 const options:Record<string,string>|undefined=usesCustom?{...Object.fromEntries(customGroups.filter(g=>chosenOptions[g.id]).map(g=>[g.name,g.options.find(o=>o.id===chosenOptions[g.id])?.label??''])),...(automaticWg?{Wastegate:automaticWg}:{}),...(note?{[egtMountingNoteLabel]:note}:{})}:selected.configurable?{Silnik:selected.id===1?engine:selected.engine,Flansza:flange,Wastegate:wg,EGT:egt?'Tak':'Nie'}:undefined;const key=selected.id+'-'+JSON.stringify(options||{});const line:CartLine={key,productId:selected.id,qty,options,unitPrice:usesCustom?selectedPrice:selected.price};
 return line;
}
