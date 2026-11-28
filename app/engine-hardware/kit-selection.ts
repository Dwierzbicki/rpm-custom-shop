import type {Diagram,Part} from './catalog';
import {m54Breakdown,groupSections} from './m54-breakdown';

export const kitCategoryIds=m54Breakdown.map(g=>g.id);
export function parseKitCategories(value:string|undefined){
 if(value===undefined)return [...kitCategoryIds];
 const ids=value.split(',');
 if(!ids.length||ids.some(id=>!kitCategoryIds.includes(id))||new Set(ids).size!==ids.length)return null;
 return kitCategoryIds.filter(id=>ids.includes(id));
}
export function kitSections(diagrams:Diagram[],parts:Part[]){
 const byKey=new Map(parts.map(p=>[p.key??p.oem,p]));
 return m54Breakdown.map(group=>({id:group.id,title:group.title,sections:groupSections(group,diagrams).map(s=>({...s,rows:s.rows.map(usage=>({usage,part:byKey.get(usage.partKey??usage.oem)}))}))}));
}
