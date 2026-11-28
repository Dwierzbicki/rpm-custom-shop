import type {TechnicalField} from './fmic-technical';
export type DiagramKind='rod'|'piston'|'turbo'|'intercooler';
export type DiagramData={kind:DiagramKind;dimensions:Record<string,string>};
// Only explicit positive millimetre measurements. Conflicting records are
// omitted rather than choosing an arbitrary value. No geometry inferred from SKU.
function dimension(fields:TechnicalField[],key:string,count=1){
 const matches=fields.filter(f=>f.key===key).map(f=>f.value.trim());
 if(!matches.length)return undefined;
 const values=matches.map(value=>{
  const parts=value.replace(/\s*mm$/i,'').trim().split(/\s*[x×*/]\s*/i);
  if(!/\bmm$/i.test(value)||parts.length!==count||parts.some(p=>!/^\d+(?:[.,]\d+)?$/.test(p)||!(Number(p.replace(',','.'))>0)))return undefined;
  return parts.map(p=>String(Number(p.replace(',','.')))).join(' × ')+' mm';
 });
 return values.every(v=>v&&v===values[0])?values[0]:undefined;
}
export function productDiagram(fields:TechnicalField[],category:string[]):DiagramData|undefined{
 let kind:DiagramKind,keys:[string,number][];
 if(category.includes('Kute korbowody')){kind='rod';keys=[['rod_length',1],['pin_diameter',1],['big_end_bore',1]]}
 else if(category.includes('Kute tłoki')){kind='piston';keys=[['piston_bore',1],['compression_height',1],['pin_diameter',1]]}
 else if(category.includes('Turbosprężarki tuningowe')){kind='turbo';keys=[['compressor_wheel',2],['turbine_wheel',2]]}
 else if(category.includes('Intercooler')){kind='intercooler';keys=[['core_dimensions',3]]}
 else return undefined;
 const dimensions:Record<string,string>={};
 for(const [key,count] of keys){const value=dimension(fields,key,count);if(value)dimensions[key]=value}
 if(!Object.keys(dimensions).length)return undefined;
 return {kind,dimensions};
}
